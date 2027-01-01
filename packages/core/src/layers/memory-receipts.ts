import { Clock, Duration, Effect, Layer } from "effect";
import { WebhookReceipts } from "../services/webhook-receipts.ts";
import type { ReceiptKey } from "../types/receipts.ts";

export const memoryReceipts: Layer.Layer<WebhookReceipts> = Layer.sync(
  WebhookReceipts,
  () => {
    const receipts = new Map<
      string,
      { token: string; processed: boolean; expiresAt: number }
    >();
    let claims = 0;
    const keyOf = ({ source, id }: ReceiptKey) => JSON.stringify([source, id]);

    return WebhookReceipts.of({
      claim: (key, lease) =>
        Clock.clockWith((clock) =>
          Effect.sync(() => {
            const now = clock.currentTimeMillisUnsafe();
            for (const [name, { expiresAt }] of receipts) {
              if (expiresAt <= now) {
                receipts.delete(name);
              }
            }
            const found = receipts.get(keyOf(key));
            if (found !== undefined) {
              return { _tag: found.processed ? "Processed" : "Processing" };
            }
            claims += 1;
            const token = String(claims);
            receipts.set(keyOf(key), {
              token,
              processed: false,
              expiresAt: now + Duration.toMillis(lease),
            });
            return { _tag: "Claimed", token };
          }),
        ),
      complete: (receipt, retention) =>
        Clock.clockWith((clock) =>
          Effect.sync(() => {
            if (receipts.get(keyOf(receipt))?.token === receipt.token) {
              receipts.set(keyOf(receipt), {
                token: receipt.token,
                processed: true,
                expiresAt:
                  clock.currentTimeMillisUnsafe() +
                  Duration.toMillis(retention),
              });
            }
          }),
        ),
      release: (receipt) =>
        Effect.sync(() => {
          if (receipts.get(keyOf(receipt))?.token === receipt.token) {
            receipts.delete(keyOf(receipt));
          }
        }),
    });
  },
);
