import { DeliveryJob, QueueError, WebhookQueue } from "../../index.ts";
import { Queue, Worker } from "bullmq";
import { Deferred, Duration, Effect, Layer, Schema } from "effect";
import type { BullMqOptions } from "../types/options.ts";

const decodeJob = Schema.decodeUnknownEffect(DeliveryJob);

const queueError = (operation: string) => (cause: unknown) =>
  new QueueError({ driver: "bullmq", operation, cause });

const closeWithin = (close: () => Promise<void>) =>
  Effect.promise(close).pipe(
    Effect.interruptible,
    Effect.timeoutOption("20 seconds"),
    Effect.ignoreCause,
  );

export const bullmq = (options: BullMqOptions): Layer.Layer<WebhookQueue> => {
  const queueName = options.queueName ?? "webhooks";
  const shared = {
    connection: options.connection,
    ...(options.prefix === undefined ? {} : { prefix: options.prefix }),
  };
  return Layer.effect(
    WebhookQueue,
    Effect.gen(function* () {
      const runFork = Effect.runForkWith(yield* Effect.context<never>());
      const queue = yield* Effect.acquireRelease(
        Effect.sync(() => {
          const instance = new Queue(queueName, shared);
          instance.on("error", (error) => {
            runFork(Effect.logWarning("BullMQ queue connection error", error));
          });
          return instance;
        }),
        (instance) => closeWithin(() => instance.close()),
      );

      return WebhookQueue.of({
        send: (job, delay) =>
          Effect.tryPromise({
            try: () =>
              queue.add("deliver", job, {
                delay: Math.max(0, Math.ceil(Duration.toMillis(delay))),
                attempts: 10,
                backoff: { type: "fixed", delay: 5000 },
                removeOnComplete: true,
                removeOnFail: 1000,
              }),
            catch: queueError("send"),
          }).pipe(Effect.asVoid),

        run: (handler, { concurrency }) =>
          Effect.scoped(
            Effect.gen(function* () {
              const context =
                yield* Effect.context<
                  Effect.Services<ReturnType<typeof handler>>
                >();
              const closed = yield* Deferred.make<never, QueueError>();
              const runPromise = Effect.runPromiseWith(context);
              yield* Effect.acquireRelease(
                Effect.sync(() => {
                  const worker = new Worker(
                    queueName,
                    (job) =>
                      runPromise(
                        decodeJob(job.data).pipe(Effect.flatMap(handler)),
                      ),
                    { ...shared, concurrency },
                  );
                  worker.on("error", (error) => {
                    runFork(Effect.logWarning("BullMQ worker error", error));
                  });
                  worker.on("closed", () => {
                    runFork(
                      Deferred.fail(
                        closed,
                        queueError("consume")(new Error("Worker closed")),
                      ),
                    );
                  });
                  return worker;
                }),
                (worker) => closeWithin(() => worker.close()),
              );
              return yield* Deferred.await(closed);
            }),
          ),
      });
    }),
  );
};
