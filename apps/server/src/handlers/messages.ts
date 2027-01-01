import { Webhooks } from "@webhook-sdk/core";
import { WebhookApi } from "@webhook-sdk/core/api";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

export const MessagesHandlers = HttpApiBuilder.group(
  WebhookApi,
  "messages",
  Effect.fn(function* (handlers) {
    const webhooks = yield* Webhooks;
    return handlers.handleAll({
      send: ({ params, payload }) =>
        webhooks
          .sendRaw({ ...params, ...payload })
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      list: ({ params, query }) =>
        webhooks
          .listMessages({ ...params, ...query, limit: query.limit ?? 50 })
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      get: ({ params }) =>
        webhooks
          .getMessage(params)
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      deliveries: ({ params }) =>
        webhooks
          .listDeliveries(params)
          .pipe(Effect.catchTag("StoreError", Effect.die)),
    });
  }),
);
