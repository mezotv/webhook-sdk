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

export const RECEIVE_SAMPLE = `import { WebhookVerifier } from "@webhook-sdk/core";
import { Config, Effect } from "effect";
import { InvoicePaid } from "./events.ts";

const receive = Effect.fn("receive")(function* (request: Request) {
  const verifier = yield* WebhookVerifier;
  const event = yield* verifier.receive([InvoicePaid], {
    secret: yield* Config.Redacted("WEBHOOK_SECRET"),
    headers: request.headers,
    body: yield* Effect.promise(() => request.text()),
  });
  yield* Effect.logInfo("Paid", event.data.invoiceId);
  return new Response(null, { status: 204 });
});

export const POST = (request: Request) =>
  receive(request).pipe(
    Effect.catchTag("SignatureError", () =>
      Effect.succeed(new Response(null, { status: 401 })),
    ),
    Effect.provide(WebhookVerifier.layer),
    Effect.runPromise,
  );`;

export const SERVER_SAMPLE = `curl https://hooks.example.com/v1/tenants/acme/messages \\
  -H "Authorization: Bearer $WEBHOOK_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "type": "invoice.paid",
    "data": { "invoiceId": "inv_204", "amount": 4900 },
    "idempotencyKey": "inv_204:paid"
  }'`;
