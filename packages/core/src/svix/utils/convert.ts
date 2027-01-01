import type {
  Delivery,
  DeliveryAttempt,
  DeliveryStatus,
  Endpoint,
  Message,
  TenantId,
} from "../../index.ts";
import { joinDeliveryId } from "../../hosted/utils/delivery-id.ts";
import { SVIX_STATUS } from "../constants/svix.ts";
import type {
  SvixAttempt,
  SvixDestination,
  SvixEndpoint,
  SvixMessage,
} from "../schemas/api.ts";
import { readEvents } from "./filters.ts";

export const toEndpoint = (
  tenantId: TenantId,
  endpoint: SvixEndpoint,
): Endpoint => ({
  id: endpoint.id,
  tenantId,
  url: endpoint.url,
  description: endpoint.description === "" ? null : endpoint.description,
  events: readEvents(endpoint),
  disabledReason: endpoint.disabled === true ? "manual" : null,
  createdAt: endpoint.createdAt,
  updatedAt: endpoint.updatedAt,
});

export const toMessage = (
  tenantId: TenantId,
  message: SvixMessage,
  idempotencyKey: string | null = null,
): Message => ({
  id: message.id,
  tenantId,
  type: message.eventType,
  body: JSON.stringify(message.payload),
  idempotencyKey,
  createdAt: message.timestamp,
});

const toStatus = (status: number): DeliveryStatus => {
  switch (status) {
    case SVIX_STATUS.succeeded:
      return "succeeded";
    case SVIX_STATUS.failed:
      return "failed";
    case SVIX_STATUS.delivering:
      return "delivering";
    case SVIX_STATUS.cancelled:
      return "cancelled";
    default:
      return "pending";
  }
};

export const toDelivery = (
  message: Message,
  destination: SvixDestination,
  attempts: ReadonlyArray<SvixAttempt>,
): Delivery => {
  const own = attempts.filter(
    ({ endpointId }) => endpointId === destination.id,
  );
  const nextAttemptAt = destination.nextAttempt ?? null;
  return {
    id: joinDeliveryId(message.id, destination.id),
    tenantId: message.tenantId,
    messageId: message.id,
    endpointId: destination.id,
    status: toStatus(destination.status),
    attempt: Math.max(1, own.length + (nextAttemptAt === null ? 0 : 1)),
    failures: own.filter(({ status }) => status === SVIX_STATUS.failed).length,
    nextAttemptAt,
    createdAt: message.createdAt,
    updatedAt: own.at(-1)?.timestamp ?? message.createdAt,
  };
};

export const toAttempt = (
  attempt: SvixAttempt,
  index: number,
): DeliveryAttempt => {
  const succeeded = attempt.status === SVIX_STATUS.succeeded;
  const statusCode =
    attempt.responseStatusCode > 0 ? attempt.responseStatusCode : null;
  return {
    deliveryId: joinDeliveryId(attempt.msgId, attempt.endpointId),
    attempt: index + 1,
    outcome: succeeded ? "succeeded" : "failed",
    statusCode,
    error: succeeded
      ? null
      : statusCode === null
        ? "request_failed"
        : `HTTP ${statusCode}`,
    responseBody: attempt.response,
    durationMs: attempt.responseDurationMs,
    attemptedAt: attempt.timestamp,
  };
};
