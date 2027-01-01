import type { WebhookHeaders } from "../types/verifier.ts";

export const readHeader = (
  headers: WebhookHeaders,
  name: string,
): string | undefined => {
  if (headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }
  const entry = Object.entries(headers).find(
    ([key]) => key.toLowerCase() === name,
  );
  const value = entry?.[1];
  return typeof value === "string" ? value : value?.[0];
};

export const readWebhookHeader = (headers: WebhookHeaders, name: string) =>
  readHeader(headers, name) ??
  readHeader(headers, name.replace(/^webhook-/, "svix-"));
