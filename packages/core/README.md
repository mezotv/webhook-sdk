# @webhook-sdk/core

Send, sign, retry and verify webhooks with [Effect](https://effect.website), on the queue you already run.

```bash
npm install @webhook-sdk/core effect
```

| Import                       | What it has                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| `@webhook-sdk/core`          | `Webhooks`, `handleWebhook`, `WebhookVerifier`, `worker`, `defineEvent` and the in-memory queue and store |
| `@webhook-sdk/core/node`     | HTTP client that blocks private addresses                                                                 |
| `@webhook-sdk/core/postgres` | Postgres store                                                                                            |
| `@webhook-sdk/core/bullmq`   | BullMQ queue                                                                                              |
| `@webhook-sdk/core/rabbitmq` | RabbitMQ queue                                                                                            |
| `@webhook-sdk/core/sqs`      | Amazon SQS queue                                                                                          |
| `@webhook-sdk/core/qstash`   | Upstash QStash queue                                                                                      |
| `@webhook-sdk/core/svix`     | Delivery through Svix                                                                                     |
| `@webhook-sdk/core/outpost`  | Delivery through Hookdeck Outpost                                                                         |
| `@webhook-sdk/core/mcp`      | MCP events for mcp-use and the official MCP SDK                                                           |
| `@webhook-sdk/core/api`      | Typed HTTP API and client for the standalone server                                                       |

Read the [documentation](https://docs.webhook-sdk.com) to get started.

MIT licensed.
