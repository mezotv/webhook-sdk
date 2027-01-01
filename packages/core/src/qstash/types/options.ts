import type { Duration, Redacted } from "effect";

export interface QstashOptions {
  readonly token: Redacted.Redacted<string>;
  readonly currentSigningKey: Redacted.Redacted<string>;
  readonly nextSigningKey: Redacted.Redacted<string>;
  readonly destination: string;
  readonly baseUrl?: string | undefined;
  readonly maxDelay?: Duration.Input | undefined;
}

export interface QstashDelivery {
  readonly signature: string | null | undefined;
  readonly body: string;
}
