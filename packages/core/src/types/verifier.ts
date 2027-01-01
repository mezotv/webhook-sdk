import type { Duration, Redacted } from "effect";

export type WebhookHeaders =
  | Headers
  | Readonly<Record<string, string | ReadonlyArray<string> | undefined>>;

export interface VerifyInput {
  readonly secret:
    | Redacted.Redacted<string>
    | ReadonlyArray<Redacted.Redacted<string>>;
  readonly headers: WebhookHeaders;
  readonly body: string;
  readonly tolerance?: Duration.Input | undefined;
}

export interface VerifiedWebhook {
  readonly id: string;
  readonly timestamp: Date;
  readonly body: string;
}

export interface SignInput {
  readonly secrets: ReadonlyArray<Redacted.Redacted<string>>;
  readonly id: string;
  readonly timestamp: number;
  readonly body: string;
}
