import { Context, type Duration, type Effect } from "effect";
import type { StoreError } from "../errors/store.ts";
import type {
  ClaimedReceipt,
  ReceiptClaim,
  ReceiptKey,
} from "../types/receipts.ts";

export class WebhookReceipts extends Context.Service<
  WebhookReceipts,
  {
    readonly claim: (
      key: ReceiptKey,
      lease: Duration.Duration,
    ) => Effect.Effect<ReceiptClaim, StoreError>;
    readonly complete: (
      receipt: ClaimedReceipt,
      retention: Duration.Duration,
    ) => Effect.Effect<void, StoreError>;
    readonly release: (
      receipt: ClaimedReceipt,
    ) => Effect.Effect<void, StoreError>;
  }
>()("@webhook-sdk/core/WebhookReceipts") {}
