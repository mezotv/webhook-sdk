import type { Redacted } from "effect";

export interface OutpostOptions {
  readonly apiKey: Redacted.Redacted<string>;
  readonly baseUrl?: string | undefined;
}
