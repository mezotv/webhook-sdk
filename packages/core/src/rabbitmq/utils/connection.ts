import { QueueError } from "../../index.ts";
import { type ConfirmChannel, connect } from "amqplib";
import { Deferred, Effect, Redacted, type Scope } from "effect";
import { DELAY_BUCKETS_SECONDS } from "../constants/delays.ts";
import type { RabbitMqOptions } from "../types/options.ts";

export const queueError = (operation: string) => (cause: unknown) =>
  new QueueError({ driver: "rabbitmq", operation, cause });

export const delayQueueName = (queueName: string, seconds: number) =>
  `${queueName}.delay.${seconds}`;

export const openChannel = Effect.fnUntraced(function* (
  options: RabbitMqOptions,
  queueName: string,
): Effect.fn.Return<
  {
    readonly channel: ConfirmChannel;
    readonly closed: Deferred.Deferred<never, QueueError>;
  },
  QueueError,
  Scope.Scope
> {
  const closed = yield* Deferred.make<never, QueueError>();
  const fail = (operation: string) => (cause?: unknown) => {
    Effect.runFork(
      Deferred.fail(
        closed,
        queueError(operation)(cause ?? new Error("Connection closed")),
      ),
    );
  };
  const connection = yield* Effect.acquireRelease(
    Effect.tryPromise({
      try: () => connect(Redacted.value(options.url)),
      catch: queueError("connect"),
    }),
    (model) => Effect.promise(() => model.close()).pipe(Effect.ignoreCause),
  );
  connection.on("error", fail("connection"));
  connection.on("close", fail("connection"));
  const channel = yield* Effect.acquireRelease(
    Effect.tryPromise({
      try: () => connection.createConfirmChannel(),
      catch: queueError("channel"),
    }),
    (open) => Effect.promise(() => open.close()).pipe(Effect.ignoreCause),
  );
  channel.on("error", fail("channel"));
  channel.on("close", fail("channel"));
  yield* Effect.tryPromise({
    try: async () => {
      await channel.assertQueue(queueName, {
        durable: true,
        arguments: { "x-queue-type": "quorum", "x-delivery-limit": -1 },
      });
      for (const seconds of DELAY_BUCKETS_SECONDS) {
        await channel.assertQueue(delayQueueName(queueName, seconds), {
          durable: true,
          messageTtl: seconds * 1000,
          deadLetterExchange: "",
          deadLetterRoutingKey: queueName,
        });
      }
    },
    catch: queueError("declare"),
  });
  return { channel, closed };
});
