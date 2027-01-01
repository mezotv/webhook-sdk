import { Effect, Schema } from "effect";
import { SqlClient } from "effect/sql";
import { MCP_EXPIRED_BATCH } from "../constants/mcp.ts";
import { MemberRows, ValueRows } from "../schemas/rows.ts";
import type { McpEventsStore } from "../types/store.ts";
import { migrateMcpEvents } from "./migrations.ts";

const decodeValues = Schema.decodeUnknownEffect(ValueRows);
const decodeMembers = Schema.decodeUnknownEffect(MemberRows);

export const postgresMcpEventsStore = Effect.gen(function* () {
  yield* migrateMcpEvents;
  const sql = (yield* SqlClient.SqlClient).withoutTransforms();
  const context = yield* Effect.context<never>();

  const run = <A, E>(
    operation: string,
    effect: Effect.Effect<A, E>,
  ): Promise<A> =>
    Effect.runPromiseWith(context)(
      effect.pipe(Effect.withSpan(`McpEventsStore.${operation}`)),
    );

  const values = (rows: Effect.Effect<unknown, unknown>) =>
    rows.pipe(Effect.flatMap(decodeValues));
  const members = (rows: Effect.Effect<unknown, unknown>) =>
    rows.pipe(
      Effect.flatMap(decodeMembers),
      Effect.map((found) => found.map(({ member }) => member)),
    );

  const digest = (member: string) =>
    sql`sha256(convert_to(${member}::text, 'UTF8'))`;

  const add = (key: string, score: number, member: string) => sql`
    INSERT INTO mcp_event_members (key, digest, member, score)
    VALUES (${key}, ${digest(member)}, ${member}, ${score})
    ON CONFLICT (key, digest) DO UPDATE SET score = EXCLUDED.score`;

  const remove = (key: string, member: string) =>
    members(sql`
      DELETE FROM mcp_event_members
      WHERE key = ${key} AND digest = ${digest(member)}
      RETURNING member`);

  const dropExpired = sql`
    DELETE FROM mcp_event_values WHERE key IN (
      SELECT key FROM mcp_event_values
      WHERE expires_at <= clock_timestamp()
      LIMIT ${MCP_EXPIRED_BATCH}
      FOR UPDATE SKIP LOCKED
    )`;

  const rank = (key: string, index: number) =>
    index < 0
      ? sql`(SELECT count(*) + ${index}::bigint FROM mcp_event_members WHERE key = ${key})`
      : sql`${index}::bigint`;

  return {
    get: (key) =>
      run(
        "get",
        values(sql`
          SELECT value FROM mcp_event_values
          WHERE key = ${key}
            AND (expires_at IS NULL OR expires_at > clock_timestamp())`).pipe(
          Effect.map(([row]) => row?.value ?? null),
        ),
      ),
    set: (key, value, ttlMs) => {
      const expiresAt =
        ttlMs === undefined
          ? sql`NULL`
          : sql`clock_timestamp() + ${ttlMs}::double precision * interval '1 millisecond'`;
      return run(
        "set",
        sql`
          INSERT INTO mcp_event_values (key, value, expires_at)
          VALUES (${key}, ${value}, ${expiresAt})
          ON CONFLICT (key) DO UPDATE
          SET value = EXCLUDED.value, expires_at = EXCLUDED.expires_at`.pipe(
          Effect.andThen(dropExpired),
          Effect.asVoid,
        ),
      );
    },
    del: (key) =>
      run(
        "del",
        sql`
          WITH dropped AS (DELETE FROM mcp_event_members WHERE key = ${key})
          DELETE FROM mcp_event_values WHERE key = ${key}`.pipe(Effect.asVoid),
      ),
    incr: (key) =>
      run(
        "incr",
        values(sql`
          INSERT INTO mcp_event_values AS current (key, value)
          VALUES (${key}, '1')
          ON CONFLICT (key) DO UPDATE SET
            value = CASE WHEN current.expires_at <= clock_timestamp() THEN '1'
              ELSE (current.value::bigint + 1)::text END,
            expires_at = CASE WHEN current.expires_at <= clock_timestamp() THEN NULL
              ELSE current.expires_at END
          RETURNING value`).pipe(Effect.map(([row]) => Number(row?.value))),
      ),
    sadd: (key, member) => run("sadd", add(key, 0, member).pipe(Effect.asVoid)),
    srem: (key, member) => run("srem", remove(key, member).pipe(Effect.asVoid)),
    smembers: (key) =>
      run(
        "smembers",
        members(sql`SELECT member FROM mcp_event_members WHERE key = ${key}`),
      ),
    zadd: (key, score, member) =>
      run("zadd", add(key, score, member).pipe(Effect.asVoid)),
    zdue: (key, max, limit) =>
      run(
        "zdue",
        members(sql`
          SELECT member FROM mcp_event_members
          WHERE key = ${key} AND score <= ${max}
          ORDER BY score, digest LIMIT ${limit}`),
      ),
    zafter: (key, min, limit) =>
      run(
        "zafter",
        members(sql`
          SELECT member FROM mcp_event_members
          WHERE key = ${key} AND score > ${min}
          ORDER BY score, digest LIMIT ${limit}`),
      ),
    zrange: (key, start, stop) =>
      run(
        "zrange",
        members(sql`
          SELECT member FROM mcp_event_members
          WHERE key = ${key}
          ORDER BY score, digest
          OFFSET greatest(0, ${rank(key, start)})
          LIMIT greatest(0, ${rank(key, stop)} - greatest(0, ${rank(key, start)}) + 1)`),
      ),
    zrem: (key, member) =>
      run(
        "zrem",
        remove(key, member).pipe(Effect.map((removed) => removed.length > 0)),
      ),
  } satisfies McpEventsStore;
});
