import { Webhooks } from "@webhook-sdk/core";
import { WebhookApi } from "@webhook-sdk/core/api";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

export const DeliveriesHandlers = HttpApiBuilder.group(
  WebhookApi,
  "deliveries",
  Effect.fn(function* (handlers) {
    const webhooks = yield* Webhooks;
    return handlers.handleAll({
      attempts: ({ params }) =>
        webhooks
          .listAttempts(params)
          .pipe(Effect.catchTag("StoreError", Effect.die)),
      replay: ({ params }) =>
        webhooks.replay(params).pipe(Effect.catchTag("StoreError", Effect.die)),
    });
  }),
);
