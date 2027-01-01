import { Duration, Effect, FiberSet, Layer, Queue, Semaphore } from "effect";
import type { DeliveryJob } from "../schemas/job.ts";
import { WebhookQueue } from "../services/webhook-queue.ts";

export const memoryQueue: Layer.Layer<WebhookQueue> = Layer.effect(
  WebhookQueue,
  Effect.gen(function* () {
    const queue = yield* Queue.unbounded<DeliveryJob>();
    const scope = yield* Effect.scope;

    const send = (job: DeliveryJob, delay: Duration.Duration) =>
      Duration.toMillis(delay) <= 0
        ? Queue.offer(queue, job).pipe(Effect.asVoid)
        : Queue.offer(queue, job).pipe(
            Effect.delay(delay),
            Effect.forkIn(scope),
            Effect.asVoid,
          );

    return WebhookQueue.of({
      send,

      run: (handler, { concurrency }) =>
        Effect.scoped(
          Effect.gen(function* () {
            const semaphore = yield* Semaphore.make(concurrency);
            const fibers = yield* FiberSet.make<void>();
            return yield* semaphore.take(1).pipe(
              Effect.andThen(Queue.take(queue)),
              Effect.flatMap((job) =>
                handler(job).pipe(
                  Effect.catchCause((cause) =>
                    Effect.logError("A delivery job failed", cause).pipe(
                      Effect.andThen(send(job, Duration.seconds(5))),
                    ),
                  ),
                  Effect.ensuring(semaphore.release(1)),
                  FiberSet.run(fibers),
                ),
              ),
              Effect.forever,
            );
          }),
        ),
    });
  }),
);
