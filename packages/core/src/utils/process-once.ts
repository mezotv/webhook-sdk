import { type Cause, Duration, Effect, Exit } from "effect";
import {
  RECEIPT_LEASE,
  RECEIPT_RETENTION,
  RECEIPT_SOURCE,
} from "../constants/receipts.ts";
import { AlreadyProcessing } from "../errors/receipts.ts";
import { WebhookReceipts } from "../services/webhook-receipts.ts";
import type { OnceResult, ProcessOnceOptions } from "../types/receipts.ts";

export const processOnce = Effect.fn("Webhooks.processOnce")(function* <
  A,
  E,
  R,
>(options: ProcessOnceOptions, effect: Effect.Effect<A, E, R>) {
  const receipts = yield* WebhookReceipts;
  const key = { source: options.source ?? RECEIPT_SOURCE, id: options.id };
  const lease = Duration.fromInputUnsafe(options.lease ?? RECEIPT_LEASE);
  const retention = Duration.fromInputUnsafe(
    options.retention ?? RECEIPT_RETENTION,
  );
  return yield* Effect.acquireUseRelease(
    receipts.claim(key, lease),
    (
      claim,
    ): Effect.Effect<
      OnceResult<A>,
      E | AlreadyProcessing | Cause.TimeoutError,
      R
    > => {
      switch (claim._tag) {
        case "Processing":
          return Effect.fail(new AlreadyProcessing(key));
        case "Processed":
          return Effect.succeed({ _tag: "Duplicate" });
        case "Claimed":
          return effect.pipe(
            Effect.timeout(lease),
            Effect.map((value): OnceResult<A> => ({
              _tag: "Processed",
              value,
            })),
          );
      }
    },
    (claim, exit) => {
      if (claim._tag !== "Claimed") {
        return Effect.void;
      }
      const receipt = { ...key, token: claim.token };
      return Exit.isSuccess(exit)
        ? receipts.complete(receipt, retention)
        : receipts
            .release(receipt)
            .pipe(
              Effect.catch((error) =>
                Effect.logWarning("A webhook receipt was not released", error),
              ),
            );
    },
  );
});
