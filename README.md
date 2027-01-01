# Webhook SDK

A TypeScript SDK built on [Effect](https://effect.website) that signs, retries and logs outgoing webhooks. Your code stays the same on BullMQ, RabbitMQ, Amazon SQS and Upstash QStash, or when Svix or Hookdeck Outpost delivers for you.

| Folder                           | What it is                             |
| -------------------------------- | -------------------------------------- |
| [`packages/core`](packages/core) | The SDK, `@webhook-sdk/core`           |
| [`apps/server`](apps/server)     | Standalone HTTP backend and worker     |
| [`apps/web`](apps/web)           | webhook-sdk.com, built with Vessel     |
| [`apps/docs`](apps/docs)         | docs.webhook-sdk.com, built with Blume |

## Develop

You need Bun 1.5, Node.js 22.19 or newer and Docker.

```bash
bun install
bun run services:up
bun run dev
```

`services:up` starts Postgres, Redis, RabbitMQ, SQS and QStash locally. To run Svix and Outpost too, use `docker compose --profile hosted up -d`. If your Postgres container is older than that profile, create the `svix` and `outpost` databases in it first.

```bash
bun run check
bun run build
```

`check` runs the linter, the formatter and the type checker.
