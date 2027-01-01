import { Effect } from "effect";
import { SqlClient } from "effect/sql";

export const initial = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE webhook_endpoints (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      url TEXT NOT NULL,
      description TEXT,
      events TEXT[] NOT NULL,
      disabled_reason TEXT,
      secret TEXT NOT NULL,
      previous_secret TEXT,
      previous_secret_expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    )`;
  yield* sql`
    CREATE INDEX webhook_endpoints_tenant ON webhook_endpoints (tenant_id, id)`;
  yield* sql`
    CREATE TABLE webhook_messages (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      type TEXT NOT NULL,
      body TEXT NOT NULL,
      idempotency_key TEXT,
      created_at TIMESTAMPTZ NOT NULL,
      UNIQUE (tenant_id, idempotency_key)
    )`;
  yield* sql`
    CREATE INDEX webhook_messages_tenant ON webhook_messages (tenant_id, id DESC)`;
  yield* sql`
    CREATE TABLE webhook_deliveries (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      message_id TEXT NOT NULL REFERENCES webhook_messages (id) ON DELETE CASCADE,
      endpoint_id TEXT NOT NULL,
      status TEXT NOT NULL,
      attempt INTEGER NOT NULL,
      failures INTEGER NOT NULL,
      next_attempt_at TIMESTAMPTZ,
      recover_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    )`;
  yield* sql`
    CREATE INDEX webhook_deliveries_message ON webhook_deliveries (message_id)`;
  yield* sql`
    CREATE INDEX webhook_deliveries_recover ON webhook_deliveries (recover_at)
    WHERE recover_at IS NOT NULL`;
  yield* sql`
    CREATE TABLE webhook_attempts (
      delivery_id TEXT NOT NULL REFERENCES webhook_deliveries (id) ON DELETE CASCADE,
      attempt INTEGER NOT NULL,
      outcome TEXT NOT NULL,
      status_code INTEGER,
      error TEXT,
      response_body TEXT,
      duration_ms INTEGER NOT NULL,
      attempted_at TIMESTAMPTZ NOT NULL,
      PRIMARY KEY (delivery_id, attempt)
    )`;
});
