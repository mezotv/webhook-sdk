import type { QueueSample } from "@/types/queues";

export const QUEUE_SAMPLES: readonly QueueSample[] = [
  {
    value: "bullmq",
    label: "BullMQ",
    delay: "Retries wait as delayed jobs in Redis. Needs bullmq and ioredis.",
    code: `import { bullmq } from "@webhook-sdk/core/bullmq";
import { Config, Effect, Layer } from "effect";

export const QueueLive = Layer.unwrap(
  Effect.gen(function* () {
    return bullmq({
      connection: { url: yield* Config.NonEmptyString("REDIS_URL") },
    });
  }),
);`,
  },
  {
    value: "rabbitmq",
    label: "RabbitMQ",
    delay:
      "Retries wait in queues that expire into the main one, so you don't need the delayed message plugin. Needs amqplib.",
    code: `import { rabbitmq } from "@webhook-sdk/core/rabbitmq";
import { Config, Effect, Layer } from "effect";

export const QueueLive = Layer.unwrap(
  Effect.gen(function* () {
    return rabbitmq({
      url: yield* Config.Redacted("RABBITMQ_URL"),
    });
  }),
);`,
  },
  {
    value: "sqs",
    label: "Amazon SQS",
    delay:
      "SQS holds a message for 15 minutes at most, so longer waits are put back until they are due. Needs @aws-sdk/client-sqs.",
    code: `import { sqs } from "@webhook-sdk/core/sqs";
import { Config, Effect, Layer } from "effect";

export const QueueLive = Layer.unwrap(
  Effect.gen(function* () {
    return sqs({
      queueUrl: yield* Config.NonEmptyString("SQS_QUEUE_URL"),
    });
  }),
);`,
  },
  {
    value: "qstash",
    label: "Upstash QStash",
    delay:
      "QStash holds the delay and calls a route in your app when the job is due. It needs no extra package.",
    code: `import { qstash } from "@webhook-sdk/core/qstash";
import { Config, Effect, Layer } from "effect";

export const QueueLive = Layer.unwrap(
  Effect.gen(function* () {
    return qstash({
      token: yield* Config.Redacted("QSTASH_TOKEN"),
      currentSigningKey: yield* Config.Redacted("QSTASH_CURRENT_SIGNING_KEY"),
      nextSigningKey: yield* Config.Redacted("QSTASH_NEXT_SIGNING_KEY"),
      destination: "https://example.com/api/webhook-jobs",
    });
  }),
);`,
  },
];
