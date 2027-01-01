import {
  Context,
  DateTime,
  Duration,
  Effect,
  Layer,
  Option,
  type Redacted,
} from "effect";
import { SecureRandom } from "effect/crypto";
import {
  FAN_OUT_CONCURRENCY,
  RECOVERY_BATCH_SIZE,
} from "../constants/delivery.ts";
import { SECRET_BYTES } from "../constants/signature.ts";
import type { StoreError } from "../errors/store.ts";
import {
  DeliveryInProgress,
  DeliveryNotFound,
  EndpointNotFound,
  type InvalidEndpointUrl,
  type InvalidPayload,
  MessageNotFound,
} from "../errors/webhooks.ts";
import type { Delivery, DeliveryAttempt } from "../schemas/delivery.ts";
import type { Endpoint } from "../schemas/endpoint.ts";
import {
  DeliveryId,
  EndpointId,
  MessageId,
  type TenantId,
} from "../schemas/ids.ts";
import type { Message } from "../schemas/message.ts";
import type { AnyWebhookEvent } from "../types/event.ts";
import type { EndpointPatch, ListMessages } from "../types/store.ts";
import type {
  CreatedEndpoint,
  CreateEndpointInput,
  DeliveryRef,
  EndpointRef,
  MessageRef,
  SendInput,
  SendRawInput,
  SentMessage,
  UpdateEndpointInput,
} from "../types/webhooks.ts";
import { encodeEventData, encodePayload } from "../utils/encode-event.ts";
import { validateEndpointUrl } from "../utils/endpoint-url.ts";
import { matchesEvent } from "../utils/event-filter.ts";
import { encodeSecret } from "../utils/secret.ts";
import { DeliveryOptions } from "./delivery-options.ts";
import { WebhookQueue } from "./webhook-queue.ts";
import { WebhookStore } from "./webhook-store.ts";

export class Webhooks extends Context.Service<
  Webhooks,
  {
    readonly send: <Event extends AnyWebhookEvent>(
      event: Event,
      input: SendInput<Event["data"]["Type"]>,
    ) => Effect.Effect<SentMessage, InvalidPayload | StoreError>;
    readonly sendRaw: (
      input: SendRawInput,
    ) => Effect.Effect<SentMessage, InvalidPayload | StoreError>;
    readonly createEndpoint: (
      input: CreateEndpointInput,
    ) => Effect.Effect<CreatedEndpoint, InvalidEndpointUrl | StoreError>;
    readonly getEndpoint: (
      ref: EndpointRef,
    ) => Effect.Effect<Endpoint, EndpointNotFound | StoreError>;
    readonly listEndpoints: (
      tenantId: TenantId,
    ) => Effect.Effect<ReadonlyArray<Endpoint>, StoreError>;
    readonly updateEndpoint: (
      input: UpdateEndpointInput,
    ) => Effect.Effect<
      Endpoint,
      EndpointNotFound | InvalidEndpointUrl | StoreError
    >;
    readonly deleteEndpoint: (
      ref: EndpointRef,
    ) => Effect.Effect<void, EndpointNotFound | StoreError>;
    readonly getSecret: (
      ref: EndpointRef,
    ) => Effect.Effect<
      Redacted.Redacted<string>,
      EndpointNotFound | StoreError
    >;
    readonly rotateSecret: (
      ref: EndpointRef,
    ) => Effect.Effect<
      Redacted.Redacted<string>,
      EndpointNotFound | StoreError
    >;
    readonly getMessage: (
      ref: MessageRef,
    ) => Effect.Effect<Message, MessageNotFound | StoreError>;
    readonly listMessages: (
      input: ListMessages,
    ) => Effect.Effect<ReadonlyArray<Message>, StoreError>;
    readonly listDeliveries: (
      ref: MessageRef,
    ) => Effect.Effect<ReadonlyArray<Delivery>, MessageNotFound | StoreError>;
    readonly listAttempts: (
      ref: DeliveryRef,
    ) => Effect.Effect<
      ReadonlyArray<DeliveryAttempt>,
      DeliveryNotFound | StoreError
    >;
    readonly replay: (
      ref: DeliveryRef,
    ) => Effect.Effect<
      Delivery,
      DeliveryNotFound | DeliveryInProgress | StoreError
    >;
    readonly recover: Effect.Effect<number, StoreError>;
  }
>()("@webhook-sdk/core/Webhooks") {
  static readonly layer: Layer.Layer<
    Webhooks,
    never,
    WebhookStore | WebhookQueue
  > = Layer.effect(
    Webhooks,
    Effect.gen(function* () {
      const store = yield* WebhookStore;
      const queue = yield* WebhookQueue;
      const random = yield* SecureRandom.SecureRandom;
      const options = yield* DeliveryOptions;
      const grace = Duration.fromInputUnsafe(options.recoveryGrace);

      const makeSecret = random
        .randomBytes(SECRET_BYTES)
        .pipe(Effect.map(encodeSecret));

      const enqueue = (deliveries: ReadonlyArray<Delivery>) =>
        Effect.forEach(
          deliveries,
          (delivery) =>
            queue
              .send(
                {
                  deliveryId: delivery.id,
                  attempt: delivery.attempt,
                  notBefore:
                    delivery.nextAttemptAt === null
                      ? 0
                      : DateTime.toEpochMillis(delivery.nextAttemptAt),
                },
                Duration.zero,
              )
              .pipe(
                Effect.catchTag("QueueError", (error) =>
                  Effect.logWarning(
                    "Could not enqueue a delivery, recovery will retry it",
                    error,
                  ).pipe(Effect.annotateLogs({ deliveryId: delivery.id })),
                ),
              ),
          { concurrency: FAN_OUT_CONCURRENCY, discard: true },
        );

      const sendRaw = Effect.fn("Webhooks.send")(function* (
        input: SendRawInput,
      ) {
        const now = yield* DateTime.now;
        const { type, body } = yield* encodePayload(input, now);
        const message: Message = {
          id: MessageId.make(`msg_${yield* random.ulid}`),
          tenantId: input.tenantId,
          type,
          body,
          idempotencyKey: input.idempotencyKey ?? null,
          createdAt: now,
        };
        yield* Effect.annotateCurrentSpan({ messageId: message.id, type });
        const endpoints = yield* store.listEndpoints(input.tenantId);
        const deliveries = yield* Effect.forEach(
          endpoints.filter(
            (endpoint) =>
              endpoint.disabledReason === null &&
              matchesEvent(endpoint.events, type),
          ),
          (endpoint) =>
            random.ulid.pipe(
              Effect.map((ulid): Delivery => ({
                id: DeliveryId.make(`dlv_${ulid}`),
                tenantId: input.tenantId,
                messageId: message.id,
                endpointId: endpoint.id,
                status: "pending",
                attempt: 1,
                failures: 0,
                nextAttemptAt: now,
                createdAt: now,
                updatedAt: now,
              })),
            ),
        );
        const inserted = yield* store.insertMessage({
          message,
          deliveries,
          recoverAt: DateTime.addDuration(now, grace),
        });
        if (!inserted.duplicate) {
          yield* enqueue(inserted.deliveries);
        }
        return inserted;
      });

      const getEndpoint = Effect.fn("Webhooks.getEndpoint")(function* (
        ref: EndpointRef,
      ) {
        const endpoint = yield* store.getEndpoint(ref);
        return yield* Option.match(endpoint, {
          onNone: () =>
            Effect.fail(new EndpointNotFound({ endpointId: ref.endpointId })),
          onSome: Effect.succeed,
        });
      });

      const getMessage = Effect.fn("Webhooks.getMessage")(function* (
        ref: MessageRef,
      ) {
        const message = yield* store.getMessage(ref);
        return yield* Option.match(message, {
          onNone: () =>
            Effect.fail(new MessageNotFound({ messageId: ref.messageId })),
          onSome: Effect.succeed,
        });
      });

      const getDelivery = Effect.fnUntraced(function* (ref: DeliveryRef) {
        const delivery = yield* store.getDelivery(ref);
        return yield* Option.match(delivery, {
          onNone: () =>
            Effect.fail(new DeliveryNotFound({ deliveryId: ref.deliveryId })),
          onSome: Effect.succeed,
        });
      });

      const getSecrets = Effect.fnUntraced(function* (ref: EndpointRef) {
        const secrets = yield* store.getSecrets(ref);
        return yield* Option.match(secrets, {
          onNone: () =>
            Effect.fail(new EndpointNotFound({ endpointId: ref.endpointId })),
          onSome: Effect.succeed,
        });
      });

      return Webhooks.of({
        send: (event, input) =>
          encodeEventData(event, input.data).pipe(
            Effect.flatMap((data) =>
              sendRaw({ ...input, type: event.type, data }),
            ),
          ),
        sendRaw,
        createEndpoint: Effect.fn("Webhooks.createEndpoint")(function* (input) {
          const url = yield* validateEndpointUrl(input.url, options);
          const now = yield* DateTime.now;
          const secret = yield* makeSecret;
          const endpoint: Endpoint = {
            id: EndpointId.make(`ep_${yield* random.ulid}`),
            tenantId: input.tenantId,
            url,
            description: input.description ?? null,
            events: input.events ?? ["*"],
            disabledReason: null,
            createdAt: now,
            updatedAt: now,
          };
          yield* store.createEndpoint(endpoint, {
            current: secret,
            previous: null,
            previousExpiresAt: null,
          });
          return { endpoint, secret };
        }),
        getEndpoint,
        listEndpoints: store.listEndpoints,
        updateEndpoint: Effect.fn("Webhooks.updateEndpoint")(function* (input) {
          const { disabled, url, tenantId, endpointId, ...rest } = input;
          const patch: EndpointPatch = {
            ...rest,
            ...(url === undefined
              ? {}
              : { url: yield* validateEndpointUrl(url, options) }),
            ...(disabled === undefined
              ? {}
              : { disabledReason: disabled ? ("manual" as const) : null }),
            updatedAt: yield* DateTime.now,
          };
          const updated = yield* store.updateEndpoint(
            { tenantId, endpointId },
            patch,
          );
          return yield* Option.match(updated, {
            onNone: () => Effect.fail(new EndpointNotFound({ endpointId })),
            onSome: Effect.succeed,
          });
        }),
        deleteEndpoint: Effect.fn("Webhooks.deleteEndpoint")(function* (ref) {
          if (!(yield* store.deleteEndpoint(ref))) {
            return yield* new EndpointNotFound({ endpointId: ref.endpointId });
          }
        }),
        getSecret: (ref) =>
          getSecrets(ref).pipe(Effect.map(({ current }) => current)),
        rotateSecret: Effect.fn("Webhooks.rotateSecret")(function* (ref) {
          const { current: previous } = yield* getSecrets(ref);
          const now = yield* DateTime.now;
          const current = yield* makeSecret;
          const updated = yield* store.setSecrets(ref, {
            current,
            previous,
            previousExpiresAt: DateTime.addDuration(
              now,
              Duration.fromInputUnsafe(options.secretOverlap),
            ),
          });
          if (!updated) {
            return yield* new EndpointNotFound({ endpointId: ref.endpointId });
          }
          return current;
        }),
        getMessage,
        listMessages: store.listMessages,
        listDeliveries: (ref) =>
          getMessage(ref).pipe(Effect.andThen(store.listDeliveries(ref))),
        listAttempts: (ref) =>
          getDelivery(ref).pipe(Effect.andThen(store.listAttempts(ref))),
        replay: Effect.fn("Webhooks.replay")(function* (ref) {
          yield* getDelivery(ref);
          const now = yield* DateTime.now;
          const replayed = yield* store.replayDelivery({
            ...ref,
            now,
            recoverAt: DateTime.addDuration(now, grace),
          });
          if (Option.isNone(replayed)) {
            return yield* new DeliveryInProgress({
              deliveryId: ref.deliveryId,
            });
          }
          yield* enqueue([replayed.value]);
          return replayed.value;
        }),
        recover: Effect.gen(function* () {
          const now = yield* DateTime.now;
          const deliveries = yield* store.recoverDeliveries({
            now,
            recoverAt: DateTime.addDuration(now, grace),
            limit: RECOVERY_BATCH_SIZE,
          });
          yield* enqueue(deliveries);
          return deliveries.length;
        }).pipe(Effect.withSpan("Webhooks.recover")),
      });
    }),
  ).pipe(Layer.provide(SecureRandom.layerWebCrypto));
}
