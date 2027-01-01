import type { Redacted } from "effect";

export interface SvixOptions {
  readonly token: Redacted.Redacted<string>;
  readonly baseUrl?: string | undefined;
}
