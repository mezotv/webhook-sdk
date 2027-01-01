import type { ConnectionOptions } from "bullmq";

export interface BullMqOptions {
  readonly connection: ConnectionOptions;
  readonly queueName?: string | undefined;
  readonly prefix?: string | undefined;
}
