import { Config, Schema } from "effect";

export const ServerConfig = Config.all({
  port: Config.Port("PORT").pipe(Config.withDefault(4000)),
  apiKey: Config.Redacted("WEBHOOK_API_KEY"),
});

export const RoleConfig = Config.Literals(
  ["all", "api", "worker"],
  "ROLE",
).pipe(Config.withDefault("all" as const));

export const QueueConfig = Config.Literals(
  ["bullmq", "rabbitmq", "sqs", "qstash", "memory"],
  "QUEUE",
);

export const QueueName = Config.NonEmptyString("QUEUE_NAME").pipe(
  Config.withDefault("webhooks"),
);

export const ConcurrencyConfig = Config.Int("WORKER_CONCURRENCY").pipe(
  Config.withDefault(20),
);

export const QstashConfig = Config.all({
  token: Config.Redacted("QSTASH_TOKEN"),
  currentSigningKey: Config.Redacted("QSTASH_CURRENT_SIGNING_KEY"),
  nextSigningKey: Config.Redacted("QSTASH_NEXT_SIGNING_KEY"),
  destination: Config.NonEmptyString("QSTASH_DESTINATION"),
  baseUrl: Config.NonEmptyString("QSTASH_URL").pipe(
    Config.withDefault("https://qstash.upstash.io"),
  ),
});

export const DeliveryConfig = Config.all({
  allowPrivateNetworks: Config.Boolean("ALLOW_PRIVATE_NETWORKS").pipe(
    Config.withDefault(false),
  ),
  timeoutMs: Config.Int("DELIVERY_TIMEOUT_MS").pipe(Config.withDefault(15_000)),
  recoveryGraceMs: Config.Int("RECOVERY_GRACE_MS").pipe(
    Config.withDefault(300_000),
  ),
  recoveryIntervalMs: Config.Int("RECOVERY_INTERVAL_MS").pipe(
    Config.withDefault(60_000),
  ),
  retryDelaysMs: Config.Array(Schema.FiniteFromString, "RETRY_DELAYS_MS").pipe(
    Config.option,
  ),
});
