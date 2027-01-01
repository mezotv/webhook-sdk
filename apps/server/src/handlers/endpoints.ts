import { Webhooks } from "@webhook-sdk/core";
import { WebhookApi } from "@webhook-sdk/core/api";
import { Effect, Redacted } from "effect";
import { HttpApiBuilder } from "effect/http-api";

export const EndpointsHandlers = HttpApiBuilder.group(
  WebhookApi,
  "endpoints",
  Effect.fn(function* (handlers) {
    const webhooks = yield* Webhooks;
    return handlers.handleAll({
      create: ({ params, payload }) =>
        webhooks.createEndpoint({ ...params, ...payload }).pipe(
          Effect.map(({ endpoint, secret }) => ({
            endpoint,
            secret: Redacted.value(secret),
          })),
          Effect.catchTag("StoreError", Effect.die),
        ),
      list: ({ params }) =>
        webhooks
          .listEndpoints(params.tenantId)
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      get: ({ params }) =>
        webhooks
          .getEndpoint(params)
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      update: ({ params, payload }) =>
        webhooks
          .updateEndpoint({ ...params, ...payload })
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      remove: ({ params }) =>
        webhooks
          .deleteEndpoint(params)
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      secret: ({ params }) =>
        webhooks.getSecret(params).pipe(
          Effect.map((secret) => ({ secret: Redacted.value(secret) })),
          Effect.catchTag("StoreError", Effect.die),
        ),
      rotateSecret: ({ params }) =>
        webhooks.rotateSecret(params).pipe(
          Effect.map((secret) => ({ secret: Redacted.value(secret) })),
          Effect.catchTag("StoreError", Effect.die),
        ),
    });
  }),
);
