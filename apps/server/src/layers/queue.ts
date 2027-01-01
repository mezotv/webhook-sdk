import { memoryQueue, worker } from "@webhook-sdk/core";
import { bullmq } from "@webhook-sdk/core/bullmq";
import { nodeHttpClient } from "@webhook-sdk/core/node";
import { qstash } from "@webhook-sdk/core/qstash";
import { rabbitmq } from "@webhook-sdk/core/rabbitmq";
import { sqs } from "@webhook-sdk/core/sqs";
import { Config, Effect, Layer, Option } from "effect";
import {
  ConcurrencyConfig,
  QstashConfig,
  QueueConfig,
  QueueName,
  RoleConfig,
} from "../config/server.ts";

const BullMqLive = Layer.unwrap(
  Effect.gen(function* () {
    const url = yield* Config.NonEmptyString("REDIS_URL");
    return bullmq({ connection: { url }, queueName: yield* QueueName });
  }),
);

const RabbitMqLive = Layer.unwrap(
  Effect.gen(function* () {
    const url = yield* Config.Redacted("RABBITMQ_URL");
    return rabbitmq({ url, queueName: yield* QueueName });
  }),
);

const SqsLive = Layer.unwrap(
  Effect.gen(function* () {
    const endpoint = yield* Config.NonEmptyString("SQS_ENDPOINT").pipe(
      Config.option,
    );
    return sqs({
      queueUrl: yield* Config.NonEmptyString("SQS_QUEUE_URL"),
      client: Option.match(endpoint, {
        onNone: () => ({}),
        onSome: (value) => ({ endpoint: value }),
      }),
    });
  }),
);

export const QstashLive = Layer.unwrap(
  Effect.gen(function* () {
    return qstash(yield* QstashConfig);
  }),
);

export const QueueLive = Layer.unwrap(
  Effect.gen(function* () {
    const queue = yield* QueueConfig;
    switch (queue) {
      case "bullmq":
        return BullMqLive;
      case "rabbitmq":
        return RabbitMqLive;
      case "sqs":
        return SqsLive;
      case "qstash":
        return QstashLive;
      case "memory":
        return memoryQueue;
    }
  }),
);

export const WorkerLive = Layer.unwrap(
  Effect.gen(function* () {
    const role = yield* RoleConfig;
    const concurrency = yield* ConcurrencyConfig;
    return role === "api" ? Layer.empty : worker({ concurrency });
  }),
).pipe(Layer.provide(nodeHttpClient));
