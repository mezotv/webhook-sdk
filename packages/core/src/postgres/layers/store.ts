import {
  type Delivery,
  type EndpointSecrets,
  StoreError,
  WebhookStore,
} from "../../index.ts";
import {
  Array as Arr,
  DateTime,
  Effect,
  Layer,
  Option,
  Redacted,
  Schema,
} from "effect";
import { SqlClient } from "effect/sql";
import {
  AttemptRow,
  DeliveryRow,
  EndpointRow,
  MessageRow,
  SecretsRow,
} from "../schemas/rows.ts";

const decodeEndpoints = Schema.decodeUnknownEffect(Schema.Array(EndpointRow));
const decodeSecrets = Schema.decodeUnknownEffect(Schema.Array(SecretsRow));
const decodeMessages = Schema.decodeUnknownEffect(Schema.Array(MessageRow));
const decodeDeliveries = Schema.decodeUnknownEffect(Schema.Array(DeliveryRow));
const decodeAttempts = Schema.decodeUnknownEffect(Schema.Array(AttemptRow));

const toDate = (value: DateTime.Utc | null) =>
  value === null ? null : DateTime.toDate(value);

const wrap =
  (operation: string) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(
      Effect.mapError((cause) => new StoreError({ operation, cause })),
      Effect.withSpan(`WebhookStore.${operation}`),
    );

export const postgresStore: Layer.Layer<
  WebhookStore,
  never,
  SqlClient.SqlClient
> = Layer.effect(
  WebhookStore,
  Effect.gen(function* () {
    const sql = (yield* SqlClient.SqlClient).withoutTransforms();

    const endpointColumns = sql.literal(
      `id, tenant_id AS "tenantId", url, description, events, disabled_reason AS "disabledReason", created_at AS "createdAt", updated_at AS "updatedAt"`,
    );
    const secretColumns = sql.literal(
      `secret AS "current", previous_secret AS "previous", previous_secret_expires_at AS "previousExpiresAt"`,
    );
    const messageColumns = sql.literal(
      `id, tenant_id AS "tenantId", type, body, idempotency_key AS "idempotencyKey", created_at AS "createdAt"`,
    );
    const deliveryColumns = sql.literal(
      `id, tenant_id AS "tenantId", message_id AS "messageId", endpoint_id AS "endpointId", status, attempt, failures, next_attempt_at AS "nextAttemptAt", created_at AS "createdAt", updated_at AS "updatedAt"`,
    );
    const attemptColumns = sql.literal(
      `delivery_id AS "deliveryId", attempt, outcome, status_code AS "statusCode", error, response_body AS "responseBody", duration_ms AS "durationMs", attempted_at AS "attemptedAt"`,
    );

    const secretValues = (secrets: EndpointSecrets) => ({
      secret: Redacted.value(secrets.current),
      previous_secret:
        secrets.previous === null ? null : Redacted.value(secrets.previous),
      previous_secret_expires_at: toDate(secrets.previousExpiresAt),
    });

    const deliveriesOf = (messageId: string) =>
      sql`SELECT ${deliveryColumns} FROM webhook_deliveries WHERE message_id = ${messageId} ORDER BY id`.pipe(
        Effect.flatMap(decodeDeliveries),
      );

    return WebhookStore.of({
      createEndpoint: (endpoint, secrets) =>
        sql`INSERT INTO webhook_endpoints ${sql.insert({
          id: endpoint.id,
          tenant_id: endpoint.tenantId,
          url: endpoint.url,
          description: endpoint.description,
          events: [...endpoint.events],
          disabled_reason: endpoint.disabledReason,
          ...secretValues(secrets),
          created_at: toDate(endpoint.createdAt),
          updated_at: toDate(endpoint.updatedAt),
        })}`.pipe(Effect.asVoid, wrap("createEndpoint")),

      getEndpoint: ({ tenantId, endpointId }) =>
        sql`SELECT ${endpointColumns} FROM webhook_endpoints WHERE id = ${endpointId} AND tenant_id = ${tenantId}`.pipe(
          Effect.flatMap(decodeEndpoints),
          Effect.map((rows) => Option.fromUndefinedOr(rows[0])),
          wrap("getEndpoint"),
        ),

      listEndpoints: (tenantId) =>
        sql`SELECT ${endpointColumns} FROM webhook_endpoints WHERE tenant_id = ${tenantId} ORDER BY id`.pipe(
          Effect.flatMap(decodeEndpoints),
          wrap("listEndpoints"),
        ),

      updateEndpoint: ({ tenantId, endpointId }, patch) =>
        sql`UPDATE webhook_endpoints SET ${sql.update({
          ...(patch.url === undefined ? {} : { url: patch.url }),
          ...(patch.description === undefined
            ? {}
            : { description: patch.description }),
          ...(patch.events === undefined ? {} : { events: [...patch.events] }),
          ...(patch.disabledReason === undefined
            ? {}
            : { disabled_reason: patch.disabledReason }),
          updated_at: toDate(patch.updatedAt),
        })} WHERE id = ${endpointId} AND tenant_id = ${tenantId} RETURNING ${endpointColumns}`.pipe(
          Effect.flatMap(decodeEndpoints),
          Effect.map((rows) => Option.fromUndefinedOr(rows[0])),
          wrap("updateEndpoint"),
        ),

      deleteEndpoint: ({ tenantId, endpointId }) =>
        sql`DELETE FROM webhook_endpoints WHERE id = ${endpointId} AND tenant_id = ${tenantId} RETURNING id`.pipe(
          Effect.map((rows) => rows.length > 0),
          wrap("deleteEndpoint"),
        ),

      getSecrets: ({ tenantId, endpointId }) =>
        sql`SELECT ${secretColumns} FROM webhook_endpoints WHERE id = ${endpointId} AND tenant_id = ${tenantId}`.pipe(
          Effect.flatMap(decodeSecrets),
          Effect.map((rows) => Option.fromUndefinedOr(rows[0])),
          wrap("getSecrets"),
        ),

      setSecrets: ({ tenantId, endpointId }, secrets) =>
        sql`UPDATE webhook_endpoints SET ${sql.update(secretValues(secrets))} WHERE id = ${endpointId} AND tenant_id = ${tenantId} RETURNING id`.pipe(
          Effect.map((rows) => rows.length > 0),
          wrap("setSecrets"),
        ),

      insertMessage: ({ message, deliveries, recoverAt }) =>
        Effect.gen(function* () {
          const inserted = yield* sql`INSERT INTO webhook_messages ${sql.insert(
            {
              id: message.id,
              tenant_id: message.tenantId,
              type: message.type,
              body: message.body,
              idempotency_key: message.idempotencyKey,
              created_at: toDate(message.createdAt),
            },
          )} ON CONFLICT (tenant_id, idempotency_key) DO NOTHING RETURNING id`;
          if (inserted.length === 0) {
            const existing =
              yield* sql`SELECT ${messageColumns} FROM webhook_messages WHERE tenant_id = ${message.tenantId} AND idempotency_key = ${message.idempotencyKey}`.pipe(
                Effect.flatMap(decodeMessages),
              );
            const original = existing[0] ?? message;
            return {
              message: original,
              deliveries: yield* deliveriesOf(original.id),
              duplicate: true,
            };
          }
          const rows = deliveries.map((delivery): Record<string, unknown> => ({
            id: delivery.id,
            tenant_id: delivery.tenantId,
            message_id: delivery.messageId,
            endpoint_id: delivery.endpointId,
            status: delivery.status,
            attempt: delivery.attempt,
            failures: delivery.failures,
            next_attempt_at: toDate(delivery.nextAttemptAt),
            recover_at: toDate(recoverAt),
            created_at: toDate(delivery.createdAt),
            updated_at: toDate(delivery.updatedAt),
          }));
          if (Arr.isArrayNonEmpty(rows)) {
            yield* sql`INSERT INTO webhook_deliveries ${sql.insert(rows)}`;
          }
          return { message, deliveries, duplicate: false };
        }).pipe(sql.withTransaction, wrap("insertMessage")),

      getMessage: ({ tenantId, messageId }) =>
        sql`SELECT ${messageColumns} FROM webhook_messages WHERE id = ${messageId} AND tenant_id = ${tenantId}`.pipe(
          Effect.flatMap(decodeMessages),
          Effect.map((rows) => Option.fromUndefinedOr(rows[0])),
          wrap("getMessage"),
        ),

      listMessages: ({ tenantId, limit, before }) =>
        sql`SELECT ${messageColumns} FROM webhook_messages WHERE ${sql.and([
          sql`tenant_id = ${tenantId}`,
          ...(before === undefined ? [] : [sql`id < ${before}`]),
        ])} ORDER BY id DESC LIMIT ${limit}`.pipe(
          Effect.flatMap(decodeMessages),
          wrap("listMessages"),
        ),

      getDelivery: ({ tenantId, deliveryId }) =>
        sql`SELECT ${deliveryColumns} FROM webhook_deliveries WHERE id = ${deliveryId} AND tenant_id = ${tenantId}`.pipe(
          Effect.flatMap(decodeDeliveries),
          Effect.map((rows) => Option.fromUndefinedOr(rows[0])),
          wrap("getDelivery"),
        ),

      listDeliveries: ({ tenantId, messageId }) =>
        sql`SELECT ${deliveryColumns} FROM webhook_deliveries WHERE message_id = ${messageId} AND tenant_id = ${tenantId} ORDER BY id`.pipe(
          Effect.flatMap(decodeDeliveries),
          wrap("listDeliveries"),
        ),

      listAttempts: ({ tenantId, deliveryId }) =>
        sql`SELECT ${attemptColumns} FROM webhook_attempts WHERE delivery_id = ${deliveryId} AND EXISTS (SELECT 1 FROM webhook_deliveries WHERE id = ${deliveryId} AND tenant_id = ${tenantId}) ORDER BY attempt`.pipe(
          Effect.flatMap(decodeAttempts),
          wrap("listAttempts"),
        ),

      claimDelivery: ({ deliveryId, attempt, now, recoverAt }) =>
        Effect.gen(function* () {
          const claimed: ReadonlyArray<Delivery> =
            yield* sql`UPDATE webhook_deliveries SET status = 'delivering', recover_at = ${toDate(recoverAt)}, updated_at = ${toDate(now)} WHERE id = ${deliveryId} AND attempt = ${attempt} AND status = 'pending' RETURNING ${deliveryColumns}`.pipe(
              Effect.flatMap(decodeDeliveries),
            );
          const delivery = claimed[0];
          if (delivery === undefined) {
            return Option.none();
          }
          const messages =
            yield* sql`SELECT ${messageColumns} FROM webhook_messages WHERE id = ${delivery.messageId}`.pipe(
              Effect.flatMap(decodeMessages),
            );
          const message = messages[0];
          if (message === undefined) {
            return Option.none();
          }
          const rows =
            yield* sql`SELECT ${endpointColumns}, ${secretColumns} FROM webhook_endpoints WHERE id = ${delivery.endpointId}`;
          const endpoint = (yield* decodeEndpoints(rows))[0];
          const secrets = (yield* decodeSecrets(rows))[0];
          return Option.some({
            delivery,
            message,
            target:
              endpoint === undefined || secrets === undefined
                ? Option.none()
                : Option.some({ endpoint, secrets }),
          });
        }).pipe(sql.withTransaction, wrap("claimDelivery")),

      finishDelivery: (input) =>
        Effect.gen(function* () {
          const updated = yield* sql`UPDATE webhook_deliveries SET ${sql.update(
            {
              status: input.status,
              attempt: input.attempt,
              failures: input.failures,
              next_attempt_at: toDate(input.nextAttemptAt),
              recover_at: toDate(input.recoverAt),
              updated_at: toDate(input.now),
            },
          )} WHERE id = ${input.deliveryId} AND attempt = ${input.claimedAttempt} AND status = 'delivering' RETURNING id`;
          if (updated.length === 0) {
            return false;
          }
          if (input.record !== null) {
            yield* sql`INSERT INTO webhook_attempts ${sql.insert({
              delivery_id: input.record.deliveryId,
              attempt: input.record.attempt,
              outcome: input.record.outcome,
              status_code: input.record.statusCode,
              error: input.record.error,
              response_body: input.record.responseBody,
              duration_ms: input.record.durationMs,
              attempted_at: toDate(input.record.attemptedAt),
            })}`;
          }
          return true;
        }).pipe(sql.withTransaction, wrap("finishDelivery")),

      replayDelivery: ({ tenantId, deliveryId, now, recoverAt }) =>
        sql`UPDATE webhook_deliveries SET status = 'pending', attempt = attempt + 1, failures = 0, next_attempt_at = ${toDate(now)}, recover_at = ${toDate(recoverAt)}, updated_at = ${toDate(now)} WHERE id = ${deliveryId} AND tenant_id = ${tenantId} AND status IN ('succeeded', 'failed', 'cancelled') RETURNING ${deliveryColumns}`.pipe(
          Effect.flatMap(decodeDeliveries),
          Effect.map((rows) => Option.fromUndefinedOr(rows[0])),
          wrap("replayDelivery"),
        ),

      recoverDeliveries: ({ now, recoverAt, limit }) =>
        sql`UPDATE webhook_deliveries SET status = 'pending', recover_at = ${toDate(recoverAt)}, updated_at = ${toDate(now)} WHERE id IN (SELECT id FROM webhook_deliveries WHERE recover_at <= ${toDate(now)} ORDER BY recover_at LIMIT ${limit} FOR UPDATE SKIP LOCKED) RETURNING ${deliveryColumns}`.pipe(
          Effect.flatMap(decodeDeliveries),
          wrap("recoverDeliveries"),
        ),
    });
  }),
);
