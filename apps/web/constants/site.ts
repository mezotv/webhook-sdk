export const SITE_URL = "https://webhook-sdk.com";
export const SITE_TITLE = "Webhook SDK: send webhooks through your own queue";
export const SITE_DESCRIPTION =
  "A TypeScript SDK built on Effect that signs, retries and logs outgoing webhooks on BullMQ, RabbitMQ, Amazon SQS or Upstash QStash.";
export const DOCS_URL = "https://docs.webhook-sdk.com";
export const GITHUB_URL = "https://github.com/mezotv/webhook-sdk";
export const INSTALL_COMMAND = "npm install @webhook-sdk/core effect";

export const NAV_LINKS = [
  { label: "Queues", href: "#queues" },
  { label: "Receiving", href: "#receiving" },
  { label: "Integrations", href: "#integrations" },
  { label: "Failures", href: "#failures" },
  { label: "Server", href: "#server" },
] as const;
