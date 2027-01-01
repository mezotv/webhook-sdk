import { Effect } from "effect";
import { Migrator, SqlClient } from "effect/sql";

const initial = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE mcp_event_values (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      expires_at TIMESTAMPTZ
    )`;
  yield* sql`
    CREATE INDEX mcp_event_values_expiry ON mcp_event_values (expires_at)
    WHERE expires_at IS NOT NULL`;
  yield* sql`
    CREATE TABLE mcp_event_members (
      key TEXT NOT NULL,
      digest BYTEA NOT NULL,
      member TEXT NOT NULL,
      score DOUBLE PRECISION NOT NULL,
      PRIMARY KEY (key, digest)
    )`;
  yield* sql`
    CREATE INDEX mcp_event_members_score ON mcp_event_members (key, score, digest)`;
});

export const migrateMcpEvents = Migrator.make({})({
  table: "mcp_event_migrations",
  loader: Migrator.fromRecord({ "0001_initial": initial }),
}).pipe(Effect.withSpan("McpEventsStore.migrate"));
