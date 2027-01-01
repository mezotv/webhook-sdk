import { Effect, Layer, Schedule } from "effect";
import type { HttpClient } from "effect/http";
import { Deliverer } from "../services/deliverer.ts";
import { DeliveryOptions } from "../services/delivery-options.ts";
import { WebhookQueue } from "../services/webhook-queue.ts";
import type { WebhookStore } from "../services/webhook-store.ts";
import { Webhooks } from "../services/webhooks.ts";

export const recovery: Layer.Layer<never, never, WebhookStore | WebhookQueue> =
  Layer.effectDiscard(
    Effect.gen(function* () {
      const webhooks = yield* Webhooks;
      const options = yield* DeliveryOptions;
      yield* webhooks.recover.pipe(
        Effect.tap((count) =>
          count > 0
            ? Effect.logInfo(`Recovered ${count} deliveries`)
            : Effect.void,
        ),
        Effect.catchTag("StoreError", (error) =>
          Effect.logError("Could not recover deliveries", error),
        ),
        Effect.repeat(Schedule.spaced(options.recoveryInterval)),
        Effect.forkScoped,
      );
    }),
  ).pipe(Layer.provide(Webhooks.layer));

export const worker = (options?: {
  readonly concurrency?: number | undefined;
}): Layer.Layer<
  never,
  never,
  WebhookQueue | WebhookStore | HttpClient.HttpClient
> =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const queue = yield* WebhookQueue;
      const deliverer = yield* Deliverer;
      yield* queue
        .run(deliverer.process, { concurrency: options?.concurrency ?? 10 })
        .pipe(
          Effect.tapError((error) =>
            Effect.logError("The queue consumer stopped, restarting", error),
          ),
          Effect.retry(
            Schedule.min([
              Schedule.exponential("500 millis"),
              Schedule.spaced("30 seconds"),
            ]),
          ),
          Effect.forkScoped,
        );
    }),
  ).pipe(Layer.provide(Deliverer.layer), Layer.merge(recovery));
