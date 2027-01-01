import type { Schema } from "effect";

export interface WebhookEvent<
  Type extends string,
  Data extends Schema.ConstraintCodec<unknown, unknown>,
> {
  readonly type: Type;
  readonly data: Data;
}

export type AnyWebhookEvent = WebhookEvent<
  string,
  Schema.ConstraintCodec<unknown, unknown>
>;

export type ReceivedEvent<Event extends AnyWebhookEvent> =
  Event extends WebhookEvent<infer Type, infer Data>
    ? {
        readonly id: string;
        readonly type: Type;
        readonly timestamp: Date;
        readonly data: Data["Type"];
      }
    : never;
