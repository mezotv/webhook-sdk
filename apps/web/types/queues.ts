export type QueueId = "bullmq" | "rabbitmq" | "sqs" | "qstash";

export interface QueueSample {
  readonly value: QueueId;
  readonly label: string;
  readonly code: string;
  readonly delay: string;
}
