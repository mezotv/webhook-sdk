import { Array as Arr, type DateTime } from "effect";
import {
  type Delivery,
  type DeliveryAttempt,
  type DeliveryId,
  type Endpoint,
  EndpointId,
  type Message,
  MessageId,
  type TenantId,
} from "../../index.ts";
import { joinDeliveryId } from "../../hosted/utils/delivery-id.ts";
import type {
  OutpostAttempt,
  OutpostDestination,
  OutpostEvent,
} from "../schemas/api.ts";

export const endpointIds = (
  ids: ReadonlyArray<string>,
): ReadonlyArray<EndpointId> =>
  ids.filter((id) => id.startsWith("ep_")).map((id) => EndpointId.make(id));

export const toTopics = (events: Endpoint["events"]) =>
  events.includes("*") ? "*" : events;

export const toEndpoint = (
  tenantId: TenantId,
  destination: OutpostDestination,
): Endpoint => ({
  id: EndpointId.make(destination.id),
  tenantId,
  url: destination.config.url ?? "",
  description: destination.metadata?.["description"] ?? null,
  events:
    destination.topics !== "*" &&
    Arr.isReadonlyArrayNonEmpty(destination.topics)
      ? destination.topics
      : ["*"],
  disabledReason: destination.disabled_at ? "manual" : null,
  createdAt: destination.created_at,
  updatedAt: destination.updated_at ?? destination.created_at,
});

export const toMessage = (
  tenantId: TenantId,
  event: OutpostEvent,
): Message => ({
  id: MessageId.make(event.id),
  tenantId,
  type: event.topic,
  body: JSON.stringify(event.data),
  idempotencyKey: null,
  createdAt: event.time,
});

export const pendingDelivery = (
  message: Message,
  endpointId: EndpointId,
  nextAttemptAt: DateTime.Utc,
): Delivery => ({
  id: joinDeliveryId(message.id, endpointId),
  tenantId: message.tenantId,
  messageId: message.id,
  endpointId,
  status: "pending",
  attempt: 1,
  failures: 0,
  nextAttemptAt,
  createdAt: message.createdAt,
  updatedAt: message.createdAt,
});

export const toDelivery = (
  message: Message,
  endpointId: EndpointId,
  attempts: ReadonlyArray<OutpostAttempt>,
): Delivery => {
  const own = attempts.filter(
    ({ destination_id }) => destination_id === endpointId,
  );
  const latest = own.at(-1);
  const pending = pendingDelivery(message, endpointId, message.createdAt);
  return latest === undefined
    ? pending
    : {
        ...pending,
        status: latest.status === "success" ? "succeeded" : "failed",
        attempt: own.length,
        failures: own.filter(({ status }) => status === "failed").length,
        nextAttemptAt: null,
        updatedAt: latest.time,
      };
};

export const toAttempt =
  (deliveryId: DeliveryId) =>
  (attempt: OutpostAttempt, index: number): DeliveryAttempt => {
    const succeeded = attempt.status === "success";
    const statusCode = /^\d{3}$/.test(attempt.code)
      ? Number(attempt.code)
      : null;
    const body = attempt.response_data?.body;
    return {
      deliveryId,
      attempt: index + 1,
      outcome: succeeded ? "succeeded" : "failed",
      statusCode,
      error: succeeded
        ? null
        : statusCode === null
          ? attempt.code
          : `HTTP ${statusCode}`,
      responseBody:
        body === undefined
          ? null
          : typeof body === "string"
            ? body
            : JSON.stringify(body),
      durationMs: attempt.latency_ms ?? 0,
      attemptedAt: attempt.time,
    };
  };
