import type { Config, Duration, Effect, Redacted } from "effect";
import type { AnyWebhookEvent, ReceivedEvent } from "./event.ts";
import type { VerifyInput } from "./verifier.ts";

export interface ReceiptKey {
  readonly source: string;
  readonly id: string;
}

export interface ClaimedReceipt extends ReceiptKey {
  readonly token: string;
}

export type ReceiptClaim =
  | { readonly _tag: "Claimed"; readonly token: string }
  | { readonly _tag: "Processing" }
  | { readonly _tag: "Processed" };

export interface ProcessOnceOptions {
  readonly id: string;
  readonly source?: string | undefined;
  readonly lease?: Duration.Input | undefined;
  readonly retention?: Duration.Input | undefined;
}

export type OnceResult<A> =
  | { readonly _tag: "Processed"; readonly value: A }
  | { readonly _tag: "Duplicate" };

export interface HandleWebhookOptions<Event extends AnyWebhookEvent, E, R>
  extends Omit<ProcessOnceOptions, "id">, Pick<VerifyInput, "tolerance"> {
  readonly events: ReadonlyArray<Event>;
  readonly secret:
    | VerifyInput["secret"]
    | Config.Config<Redacted.Redacted<string>>;
  readonly onEvent: (
    event: ReceivedEvent<Event>,
  ) => Effect.Effect<unknown, E, R>;
}
