import { Context, type Duration, type Effect } from "effect";
import type { QueueError } from "../errors/queue.ts";
import type { DeliveryJob } from "../schemas/job.ts";

export class WebhookQueue extends Context.Service<
  WebhookQueue,
  {
    readonly send: (
      job: DeliveryJob,
      delay: Duration.Duration,
    ) => Effect.Effect<void, QueueError>;
    readonly run: <E, R>(
      handler: (job: DeliveryJob) => Effect.Effect<void, E, R>,
      options: { readonly concurrency: number },
    ) => Effect.Effect<never, QueueError, R>;
  }
>()("@webhook-sdk/core/WebhookQueue") {}
