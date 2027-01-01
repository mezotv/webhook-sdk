export const SEND_SAMPLE = `import { defineEvent, TenantId, Webhooks, worker } from "@webhook-sdk/core";
import { nodeHttpClient } from "@webhook-sdk/core/node";
import { Effect, Layer, Schema } from "effect";
import { QueueLive } from "./queue.ts";
import { StoreLive } from "./store.ts";

const InvoicePaid = defineEvent(
  "invoice.paid",
  Schema.Struct({ invoiceId: Schema.String, amount: Schema.Int }),
);

export const invoicePaid = Effect.gen(function* () {
  const webhooks = yield* Webhooks;
  yield* webhooks.send(InvoicePaid, {
    tenantId: TenantId.make("acme"),
    data: { invoiceId: "inv_204", amount: 4900 },
    idempotencyKey: "inv_204:paid",
  });
});

export const WebhooksLive = Layer.merge(
  Webhooks.layer,
  worker({ concurrency: 20 }),
).pipe(Layer.provide([QueueLive, StoreLive, nodeHttpClient]));`;

export const RECEIVE_SAMPLE = `import { handleWebhook } from "@webhook-sdk/core";
import { Config, Effect } from "effect";
import { InvoicePaid } from "./events.ts";
import { runtime } from "./runtime.ts";

const handle = handleWebhook({
  events: [InvoicePaid],
  secret: Config.Redacted("WEBHOOK_SECRET"),
  onEvent: (event) => Effect.logInfo("Paid", event.data.invoiceId),
});

export const POST = (request: Request) => runtime.runPromise(handle(request));`;

export const SERVER_SAMPLE = `curl https://hooks.example.com/v1/tenants/acme/messages \\
  -H "Authorization: Bearer $WEBHOOK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "type": "invoice.paid",
    "data": { "invoiceId": "inv_204", "amount": 4900 },
    "idempotencyKey": "inv_204:paid"
  }'`;
