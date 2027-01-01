import { DateTime, Effect, Layer, Option } from "effect";
import type { Delivery } from "../schemas/delivery.ts";
import { WebhookStore } from "../services/webhook-store.ts";
import type { MemoryState } from "../types/memory-store.ts";
import type {
  DeliveryRef,
  EndpointRef,
  MessageRef,
} from "../types/webhooks.ts";

export const memoryStore: Layer.Layer<WebhookStore> = Layer.sync(
  WebhookStore,
  () => {
    const state: MemoryState = {
      endpoints: new Map(),
      messages: new Map(),
      deliveries: new Map(),
      attempts: new Map(),
    };

    const findEndpoint = (ref: EndpointRef) => {
      const entry = state.endpoints.get(ref.endpointId);
      return entry?.endpoint.tenantId === ref.tenantId ? entry : undefined;
    };
    const findMessage = (ref: MessageRef) => {
      const message = state.messages.get(ref.messageId);
      return message?.tenantId === ref.tenantId ? message : undefined;
    };
    const findDelivery = (ref: DeliveryRef) => {
      const entry = state.deliveries.get(ref.deliveryId);
      return entry?.delivery.tenantId === ref.tenantId ? entry : undefined;
    };
    const deliveriesOf = (messageId: string): ReadonlyArray<Delivery> =>
      [...state.deliveries.values()]
        .map(({ delivery }) => delivery)
        .filter((delivery) => delivery.messageId === messageId);

    return WebhookStore.of({
      createEndpoint: (endpoint, secrets) =>
        Effect.sync(() => {
          state.endpoints.set(endpoint.id, { endpoint, secrets });
        }),
      getEndpoint: (ref) =>
        Effect.sync(() => Option.fromUndefinedOr(findEndpoint(ref)?.endpoint)),
      listEndpoints: (tenantId) =>
        Effect.sync(() =>
          [...state.endpoints.values()]
            .map(({ endpoint }) => endpoint)
            .filter((endpoint) => endpoint.tenantId === tenantId),
        ),
      updateEndpoint: (ref, patch) =>
        Effect.sync(() => {
          const entry = findEndpoint(ref);
          if (entry === undefined) {
            return Option.none();
          }
          const endpoint = { ...entry.endpoint, ...patch };
          state.endpoints.set(endpoint.id, { ...entry, endpoint });
          return Option.some(endpoint);
        }),
      deleteEndpoint: (ref) =>
        Effect.sync(
          () =>
            findEndpoint(ref) !== undefined &&
            state.endpoints.delete(ref.endpointId),
        ),
      getSecrets: (ref) =>
        Effect.sync(() => Option.fromUndefinedOr(findEndpoint(ref)?.secrets)),
      setSecrets: (ref, secrets) =>
        Effect.sync(() => {
          const entry = findEndpoint(ref);
          if (entry === undefined) {
            return false;
          }
          state.endpoints.set(ref.endpointId, { ...entry, secrets });
          return true;
        }),
      insertMessage: ({ message, deliveries, recoverAt }) =>
        Effect.sync(() => {
          const existing =
            message.idempotencyKey === null
              ? undefined
              : [...state.messages.values()].find(
                  (candidate) =>
                    candidate.tenantId === message.tenantId &&
                    candidate.idempotencyKey === message.idempotencyKey,
                );
          if (existing !== undefined) {
            return {
              message: existing,
              deliveries: deliveriesOf(existing.id),
              duplicate: true,
            };
          }
          state.messages.set(message.id, message);
          for (const delivery of deliveries) {
            state.deliveries.set(delivery.id, { delivery, recoverAt });
          }
          return { message, deliveries, duplicate: false };
        }),
      getMessage: (ref) =>
        Effect.sync(() => Option.fromUndefinedOr(findMessage(ref))),
      listMessages: ({ tenantId, limit, before }) =>
        Effect.sync(() =>
          [...state.messages.values()]
            .filter(
              (message) =>
                message.tenantId === tenantId &&
                (before === undefined || message.id < before),
            )
            .toSorted((a, b) => (a.id < b.id ? 1 : -1))
            .slice(0, limit),
        ),
      getDelivery: (ref) =>
        Effect.sync(() => Option.fromUndefinedOr(findDelivery(ref)?.delivery)),
      listDeliveries: (ref) =>
        Effect.sync(() =>
          findMessage(ref) === undefined ? [] : deliveriesOf(ref.messageId),
        ),
      listAttempts: (ref) =>
        Effect.sync(() =>
          findDelivery(ref) === undefined
            ? []
            : (state.attempts.get(ref.deliveryId) ?? []),
        ),
      claimDelivery: ({ deliveryId, attempt, now, recoverAt }) =>
        Effect.sync(() => {
          const entry = state.deliveries.get(deliveryId);
          const message = entry && state.messages.get(entry.delivery.messageId);
          if (
            entry === undefined ||
            message === undefined ||
            entry.delivery.status !== "pending" ||
            entry.delivery.attempt !== attempt
          ) {
            return Option.none();
          }
          const delivery: Delivery = {
            ...entry.delivery,
            status: "delivering",
            updatedAt: now,
          };
          state.deliveries.set(deliveryId, { delivery, recoverAt });
          return Option.some({
            delivery,
            message,
            target: Option.fromUndefinedOr(
              state.endpoints.get(delivery.endpointId),
            ),
          });
        }),
      finishDelivery: (input) =>
        Effect.sync(() => {
          const entry = state.deliveries.get(input.deliveryId);
          if (
            entry === undefined ||
            entry.delivery.status !== "delivering" ||
            entry.delivery.attempt !== input.claimedAttempt
          ) {
            return false;
          }
          state.deliveries.set(input.deliveryId, {
            delivery: {
              ...entry.delivery,
              status: input.status,
              attempt: input.attempt,
              failures: input.failures,
              nextAttemptAt: input.nextAttemptAt,
              updatedAt: input.now,
            },
            recoverAt: input.recoverAt,
          });
          if (input.record !== null) {
            state.attempts.set(input.deliveryId, [
              ...(state.attempts.get(input.deliveryId) ?? []),
              input.record,
            ]);
          }
          return true;
        }),
      replayDelivery: ({ now, recoverAt, ...ref }) =>
        Effect.sync(() => {
          const entry = findDelivery(ref);
          if (
            entry === undefined ||
            entry.delivery.status === "pending" ||
            entry.delivery.status === "delivering"
          ) {
            return Option.none();
          }
          const delivery: Delivery = {
            ...entry.delivery,
            status: "pending",
            attempt: entry.delivery.attempt + 1,
            failures: 0,
            nextAttemptAt: now,
            updatedAt: now,
          };
          state.deliveries.set(delivery.id, { delivery, recoverAt });
          return Option.some(delivery);
        }),
      recoverDeliveries: ({ now, recoverAt, limit }) =>
        Effect.sync(() =>
          [...state.deliveries.values()]
            .filter(
              (entry) =>
                entry.recoverAt !== null &&
                DateTime.isLessThanOrEqualTo(entry.recoverAt, now),
            )
            .slice(0, limit)
            .map((entry) => {
              const delivery: Delivery = {
                ...entry.delivery,
                status: "pending",
                updatedAt: now,
              };
              state.deliveries.set(delivery.id, { delivery, recoverAt });
              return delivery;
            }),
        ),
    });
  },
);
