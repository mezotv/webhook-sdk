import { Schema } from "effect";
import { DeliveryId, EndpointId, MessageId, TenantId } from "./ids.ts";

export const DeliveryStatus = Schema.Literals([
  "pending",
  "delivering",
  "succeeded",
  "failed",
  "cancelled",
]);
export type DeliveryStatus = typeof DeliveryStatus.Type;

export const Delivery = Schema.Struct({
  id: DeliveryId,
  tenantId: TenantId,
  messageId: MessageId,
  endpointId: EndpointId,
  status: DeliveryStatus,
  attempt: Schema.Int,
  failures: Schema.Int,
  nextAttemptAt: Schema.NullOr(Schema.DateTimeUtcFromString),
  createdAt: Schema.DateTimeUtcFromString,
  updatedAt: Schema.DateTimeUtcFromString,
});
export interface Delivery extends Schema.Schema.Type<typeof Delivery> {}

export const DeliveryAttempt = Schema.Struct({
  deliveryId: DeliveryId,
  attempt: Schema.Int,
  outcome: Schema.Literals(["succeeded", "failed"]),
  statusCode: Schema.NullOr(Schema.Int),
  error: Schema.NullOr(Schema.String),
  responseBody: Schema.NullOr(Schema.String),
  durationMs: Schema.Int,
  attemptedAt: Schema.DateTimeUtcFromString,
});
export interface DeliveryAttempt extends Schema.Schema.Type<
  typeof DeliveryAttempt
> {}
