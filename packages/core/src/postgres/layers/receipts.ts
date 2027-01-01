import { Duration, Effect, Layer, Schema } from "effect";
import { Migrator, SqlClient, type SqlError } from "effect/sql";
import { StoreError, WebhookReceipts } from "../../index.ts";
import { RECEIPT_EXPIRED_BATCH } from "../../constants/receipts.ts";
import { receipts } from "../migrations/receipts-0001-initial.ts";
import { ReceiptStateRows, ReceiptTokenRows } from "../schemas/rows.ts";

const decodeTokens = Schema.decodeUnknownEffect(ReceiptTokenRows);
const decodeStates = Schema.decodeUnknownEffect(ReceiptStateRows);

const wrap =
  (operation: string) =>
  <A, E>(effect: Effect.Effect<A, E>) =>
    effect.pipe(
      Effect.mapError((cause) => new StoreError({ operation, cause })),
      Effect.withSpan(`WebhookReceipts.${operation}`),
    );

const migrate = Migrator.make({})({
  table: "webhook_receipt_migrations",
  loader: Migrator.fromRecord({ "0001_initial": receipts }),
}).pipe(Effect.withSpan("WebhookReceipts.migrate"));

export const postgresReceipts: Layer.Layer<
  WebhookReceipts,
  Migrator.MigrationError | SqlError.SqlError,
  SqlClient.SqlClient
> = Layer.effect(
  WebhookReceipts,
  Effect.gen(function* () {
    yield* migrate;
    const sql = (yield* SqlClient.SqlClient).withoutTransforms();
    const expiry = (duration: Duration.Duration) =>
      sql`clock_timestamp() + ${Duration.toMillis(duration)}::double precision * interval '1 millisecond'`;

    const dropExpired = sql`
      DELETE FROM webhook_receipts WHERE (source, id) IN (
        SELECT source, id FROM webhook_receipts
        WHERE expires_at <= clock_timestamp()
        LIMIT ${RECEIPT_EXPIRED_BATCH}
        FOR UPDATE SKIP LOCKED
      )`;

    return WebhookReceipts.of({
      claim: Effect.fnUntraced(function* ({ source, id }, lease) {
        const [claimed] = yield* sql`
          INSERT INTO webhook_receipts AS current (source, id, token, processed, expires_at)
          VALUES (${source}, ${id}, gen_random_uuid(), false, ${expiry(lease)})
          ON CONFLICT (source, id) DO UPDATE SET
            token = EXCLUDED.token,
            processed = false,
            expires_at = EXCLUDED.expires_at
          WHERE current.expires_at <= clock_timestamp()
          RETURNING token::text`.pipe(Effect.flatMap(decodeTokens));
        if (claimed !== undefined) {
          yield* dropExpired;
          return { _tag: "Claimed" as const, token: claimed.token };
        }
        const [found] = yield* sql`
          SELECT processed FROM webhook_receipts
          WHERE source = ${source} AND id = ${id}`.pipe(
          Effect.flatMap(decodeStates),
        );
        return found?.processed
          ? { _tag: "Processed" as const }
          : { _tag: "Processing" as const };
      }, wrap("claim")),
      complete: ({ source, id, token }, retention) =>
        sql`
          UPDATE webhook_receipts
          SET processed = true, expires_at = ${expiry(retention)}
          WHERE source = ${source} AND id = ${id} AND token = ${token}::uuid`.pipe(
          Effect.asVoid,
          wrap("complete"),
        ),
      release: ({ source, id, token }) =>
        sql`
          DELETE FROM webhook_receipts
          WHERE source = ${source} AND id = ${id} AND token = ${token}::uuid`.pipe(
          Effect.asVoid,
          wrap("release"),
        ),
    });
  }),
);
