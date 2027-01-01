import type { Redacted } from "effect";

export interface HostedClientOptions {
  readonly provider: string;
  readonly baseUrl: string;
  readonly token: Redacted.Redacted<string>;
}

export interface HostedRequest {
  readonly operation: string;
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: ReadonlyArray<string>;
  readonly query?: Readonly<Record<string, string | number | undefined>>;
  readonly body?: unknown;
  readonly repeatable?: boolean;
}
