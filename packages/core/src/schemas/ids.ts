import { Schema } from "effect";

export const TenantId = Schema.NonEmptyString.pipe(Schema.brand("TenantId"));
export type TenantId = typeof TenantId.Type;

export const EndpointId = Schema.String.check(
  Schema.isStartingWith("ep_"),
).pipe(Schema.brand("EndpointId"));
export type EndpointId = typeof EndpointId.Type;

export const MessageId = Schema.String.check(
  Schema.isStartingWith("msg_"),
).pipe(Schema.brand("MessageId"));
export type MessageId = typeof MessageId.Type;

export const DeliveryId = Schema.String.check(
  Schema.isStartingWith("dlv_"),
).pipe(Schema.brand("DeliveryId"));
export type DeliveryId = typeof DeliveryId.Type;
