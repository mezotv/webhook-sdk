import { Effect } from "effect";
import { SqlClient } from "effect/sql";

export const receipts = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE webhook_receipts (
      source TEXT NOT NULL,
      id TEXT NOT NULL,
      token UUID NOT NULL,
      processed BOOLEAN NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      PRIMARY KEY (source, id)
    )`;
  yield* sql`
    CREATE INDEX webhook_receipts_expiry ON webhook_receipts (expires_at)`;
});
