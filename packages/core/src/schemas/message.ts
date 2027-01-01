import { Schema } from "effect";
import { MessageId, TenantId } from "./ids.ts";

export const EventType = Schema.String.check(
  Schema.isPattern(/^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/),
);

export const Message = Schema.Struct({
  id: MessageId,
  tenantId: TenantId,
  type: EventType,
  body: Schema.String,
  idempotencyKey: Schema.NullOr(Schema.String),
  createdAt: Schema.DateTimeUtcFromString,
});
export interface Message extends Schema.Schema.Type<typeof Message> {}

export const WebhookPayload = Schema.Struct({
  type: EventType,
  timestamp: Schema.DateTimeUtcFromString,
  data: Schema.Json,
});
export interface WebhookPayload extends Schema.Schema.Type<
  typeof WebhookPayload
> {}
