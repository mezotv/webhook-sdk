import {
  DeleteMessageCommand,
  type Message,
  ReceiveMessageCommand,
  SendMessageCommand,
  SQSClient,
} from "@aws-sdk/client-sqs";
import { DeliveryJobJson, QueueError, WebhookQueue } from "../../index.ts";
import { Duration, Effect, Layer, Schema } from "effect";
import type { SqsOptions } from "../types/options.ts";

const MAX_DELAY_SECONDS = 900;
const MAX_BATCH = 10;

const decodeJob = Schema.decodeEffect(DeliveryJobJson);
const encodeJob = Schema.encodeEffect(DeliveryJobJson);

const queueError = (operation: string) => (cause: unknown) =>
  new QueueError({ driver: "sqs", operation, cause });

export const sqs = (options: SqsOptions): Layer.Layer<WebhookQueue> =>
  Layer.effect(
    WebhookQueue,
    Effect.gen(function* () {
      const client = yield* Effect.acquireRelease(
        Effect.sync(() => new SQSClient(options.client ?? {})),
        (instance) => Effect.sync(() => instance.destroy()),
      );
      const { queueUrl } = options;

      return WebhookQueue.of({
        send: (job, delay) =>
          encodeJob(job).pipe(
            Effect.orDie,
            Effect.flatMap((body) =>
              Effect.tryPromise({
                try: (abortSignal) =>
                  client.send(
                    new SendMessageCommand({
                      QueueUrl: queueUrl,
                      MessageBody: body,
                      DelaySeconds: Math.min(
                        MAX_DELAY_SECONDS,
                        Math.max(0, Math.ceil(Duration.toSeconds(delay))),
                      ),
                    }),
                    { abortSignal },
                  ),
                catch: queueError("send"),
              }),
            ),
            Effect.asVoid,
          ),

        run: (handler, { concurrency }) => {
          const batch = Math.min(MAX_BATCH, concurrency);

          const handle = (message: Message) =>
            decodeJob(message.Body ?? "").pipe(
              Effect.flatMap(handler),
              Effect.andThen(
                Effect.tryPromise({
                  try: () =>
                    client.send(
                      new DeleteMessageCommand({
                        QueueUrl: queueUrl,
                        ReceiptHandle: message.ReceiptHandle,
                      }),
                    ),
                  catch: queueError("delete"),
                }),
              ),
              Effect.catchCause((cause) =>
                Effect.logError(
                  "A delivery job failed, SQS will redeliver it",
                  cause,
                ),
              ),
            );

          const poll = Effect.tryPromise({
            try: (abortSignal) =>
              client.send(
                new ReceiveMessageCommand({
                  QueueUrl: queueUrl,
                  MaxNumberOfMessages: batch,
                  WaitTimeSeconds: 20,
                  VisibilityTimeout: options.visibilityTimeoutSeconds ?? 60,
                }),
                { abortSignal },
              ),
            catch: queueError("receive"),
          }).pipe(
            Effect.flatMap(({ Messages }) =>
              Effect.uninterruptible(
                Effect.forEach(Messages ?? [], handle, {
                  concurrency: batch,
                  discard: true,
                }),
              ),
            ),
            Effect.forever,
          );

          return Effect.all(
            Array.from({ length: Math.ceil(concurrency / batch) }, () => poll),
            { concurrency: "unbounded" },
          ).pipe(Effect.andThen(Effect.never));
        },
      });
    }),
  );
