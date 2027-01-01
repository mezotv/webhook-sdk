import type { SQSClientConfig } from "@aws-sdk/client-sqs";

export interface SqsOptions {
  readonly queueUrl: string;
  readonly client?: SQSClientConfig | undefined;
  readonly visibilityTimeoutSeconds?: number | undefined;
}
