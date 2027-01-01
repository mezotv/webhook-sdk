import {
  type DeliveryJob,
  DeliveryJobJson,
  type QueueError,
  WebhookQueue,
} from "../../index.ts";
import type { ConfirmChannel, ConsumeMessage } from "amqplib";
import {
  Deferred,
  Duration,
  Effect,
  FiberSet,
  Layer,
  RcRef,
  Schema,
} from "effect";
import { RETRY_DELAY_SECONDS } from "../constants/delays.ts";
import type { RabbitMqOptions } from "../types/options.ts";
import {
  delayQueueName,
  openChannel,
  queueError,
} from "../utils/connection.ts";
import { delayBucket } from "../utils/delay-bucket.ts";

const decodeJob = Schema.decodeEffect(DeliveryJobJson);
const encodeJob = Schema.encodeEffect(DeliveryJobJson);

const publish = (
  channel: ConfirmChannel,
  queue: string,
  content: string,
): Effect.Effect<void, QueueError> =>
  Effect.callback((resume) => {
    try {
      channel.sendToQueue(
        queue,
        Buffer.from(content),
        { persistent: true, contentType: "application/json" },
        (error) => {
          resume(
            error ? Effect.fail(queueError("publish")(error)) : Effect.void,
          );
        },
      );
    } catch (cause) {
      resume(Effect.fail(queueError("publish")(cause)));
    }
  });

export const rabbitmq = (
  options: RabbitMqOptions,
): Layer.Layer<WebhookQueue> => {
  const queueName = options.queueName ?? "webhooks";
  return Layer.effect(
    WebhookQueue,
    Effect.gen(function* () {
      const producer = yield* RcRef.make({
        acquire: openChannel(options, queueName),
        idleTimeToLive: "5 minutes",
      });

      const sendOnce = (queue: string, content: string) =>
        Effect.scoped(
          RcRef.get(producer).pipe(
            Effect.flatMap(({ channel, closed }) =>
              publish(channel, queue, content).pipe(
                Effect.raceFirst(Deferred.await(closed)),
              ),
            ),
          ),
        ).pipe(Effect.tapError(() => RcRef.invalidate(producer)));

      const send = (job: DeliveryJob, delay: Duration.Duration) => {
        const bucket = delayBucket(Duration.toMillis(delay));
        const queue =
          bucket === null ? queueName : delayQueueName(queueName, bucket);
        return encodeJob(job).pipe(
          Effect.orDie,
          Effect.flatMap((content) =>
            sendOnce(queue, content).pipe(
              Effect.retry({ times: 1 }),
              Effect.timeoutOrElse({
                duration: "10 seconds",
                orElse: () =>
                  Effect.fail(queueError("publish")(new Error("Timed out"))),
              }),
            ),
          ),
        );
      };

      return WebhookQueue.of({
        send,

        run: (handler, { concurrency }) =>
          Effect.scoped(
            Effect.gen(function* () {
              const { channel, closed } = yield* openChannel(
                options,
                queueName,
              );
              const fibers = yield* FiberSet.make<void>();
              const runFork =
                yield* FiberSet.runtime(fibers)<
                  Effect.Services<ReturnType<typeof handler>>
                >();

              const acknowledge = (message: ConsumeMessage) =>
                Effect.sync(() => channel.ack(message)).pipe(
                  Effect.ignoreCause,
                );

              const handle = (message: ConsumeMessage) => {
                const content = message.content.toString();
                return decodeJob(content).pipe(
                  Effect.flatMap(handler),
                  Effect.catchCause((cause) =>
                    Effect.logError("A delivery job failed", cause).pipe(
                      Effect.andThen(
                        publish(
                          channel,
                          delayQueueName(queueName, RETRY_DELAY_SECONDS),
                          content,
                        ),
                      ),
                    ),
                  ),
                  Effect.andThen(acknowledge(message)),
                  Effect.catchTag("QueueError", (error) =>
                    Effect.logError("Could not requeue a job", error),
                  ),
                );
              };

              yield* Effect.tryPromise({
                try: () => channel.prefetch(concurrency),
                catch: queueError("prefetch"),
              });
              yield* Effect.acquireRelease(
                Effect.tryPromise({
                  try: () =>
                    channel.consume(queueName, (message) => {
                      if (message === null) {
                        Effect.runFork(
                          Deferred.fail(
                            closed,
                            queueError("consume")(
                              new Error("The consumer was cancelled"),
                            ),
                          ),
                        );
                        return;
                      }
                      runFork(handle(message));
                    }),
                  catch: queueError("consume"),
                }),
                ({ consumerTag }) =>
                  Effect.promise(() => channel.cancel(consumerTag)).pipe(
                    Effect.ignoreCause,
                    Effect.andThen(FiberSet.awaitEmpty(fibers)),
                  ),
              );
              return yield* Deferred.await(closed);
            }),
          ),
      });
    }),
  );
};
