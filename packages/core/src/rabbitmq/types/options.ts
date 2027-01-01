import type { Redacted } from "effect";

export interface RabbitMqOptions {
  readonly url: Redacted.Redacted<string>;
  readonly queueName?: string | undefined;
}
