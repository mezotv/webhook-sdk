import {
  DateTime,
  Duration,
  Effect,
  Layer,
  Option,
  Redacted,
  type Schema,
} from "effect";
import { Digest, SecureRandom } from "effect/crypto";
import { FetchHttpClient } from "effect/http";
import {
  DeliveryNotFound,
  DeliveryOptions,
  EndpointId,
  EndpointNotFound,
  type EndpointRef,
  type Message,
  MessageId,
  MessageNotFound,
  type MessageRef,
  type SendRawInput,
  type TenantId,
  Webhooks,
} from "../../index.ts";
import { SECRET_BYTES } from "../../constants/signature.ts";
import { type HostedError, toStoreError } from "../../hosted/errors/hosted.ts";
import type { HostedRequest } from "../../hosted/types/client.ts";
import { makeHostedClient } from "../../hosted/utils/client.ts";
import { splitDeliveryId } from "../../hosted/utils/delivery-id.ts";
import { makeIdempotentId } from "../../hosted/utils/idempotent-id.ts";
import { onStatus } from "../../hosted/utils/recover-status.ts";
import { encodeEventData, encodePayload } from "../../utils/encode-event.ts";
import { validateEndpointUrl } from "../../utils/endpoint-url.ts";
import { encodeSecret } from "../../utils/secret.ts";
import {
  OUTPOST_DEFAULT_URL,
  OUTPOST_PAGE_SIZE,
  OUTPOST_TIE_MARGIN,
} from "../constants/outpost.ts";
import {
  type OutpostAttempt,
  OutpostAttemptPage,
  OutpostDestination,
  OutpostDestinations,
  OutpostEvent,
  OutpostEventPage,
  OutpostPublished,
} from "../schemas/api.ts";
import type { OutpostOptions } from "../types/options.ts";
import {
  endpointIds,
  pendingDelivery,
  toAttempt,
  toDelivery,
  toEndpoint,
  toMessage,
  toTopics,
} from "../utils/convert.ts";

export const outpost = (options: OutpostOptions): Layer.Layer<Webhooks> =>
  Layer.effect(
    Webhooks,
    Effect.gen(function* () {
      const client = yield* makeHostedClient({
        provider: "Outpost",
        baseUrl: options.baseUrl ?? OUTPOST_DEFAULT_URL,
        token: options.apiKey,
      });
      const makeId = yield* makeIdempotentId;
      const random = yield* SecureRandom.SecureRandom;
      const deliveryOptions = yield* DeliveryOptions;
      const makeSecret = random
        .randomBytes(SECRET_BYTES)
        .pipe(Effect.map(encodeSecret));

      const destinationPath = (
        { tenantId, endpointId }: EndpointRef,
        ...path: ReadonlyArray<string>
      ) => ["tenants", tenantId, "destinations", endpointId, ...path];

      const endpointRequest = <A, I>(
        endpointId: EndpointId,
        request: HostedRequest,
        schema: Schema.Codec<A, I>,
      ) =>
        client
          .json(request, schema)
          .pipe(
            onStatus(404, () =>
              Effect.fail(new EndpointNotFound({ endpointId })),
            ),
          );

      const getDestination = (ref: EndpointRef) =>
        endpointRequest(
          ref.endpointId,
          {
            operation: "getEndpoint",
            method: "GET",
            path: destinationPath(ref),
          },
          OutpostDestination,
        );

      const getSecret = Effect.fn("Webhooks.getSecret")(function* (
        ref: EndpointRef,
      ) {
        const { credentials } = yield* getDestination(ref);
        return (
          credentials?.secret ??
          (yield* new EndpointNotFound({ endpointId: ref.endpointId }))
        );
      });

      const getEvent = Effect.fnUntraced(function* (ref: MessageRef) {
        return yield* client
          .json(
            {
              operation: "getMessage",
              method: "GET",
              path: ["events", ref.messageId],
              query: { tenant_id: ref.tenantId },
            },
            OutpostEvent,
          )
          .pipe(
            onStatus(404, () =>
              Effect.fail(new MessageNotFound({ messageId: ref.messageId })),
            ),
          );
      });

      const attemptsOf = Effect.fnUntraced(
        function* (
          ref: MessageRef,
          endpointId?: EndpointId,
        ): Effect.fn.Return<ReadonlyArray<OutpostAttempt>, HostedError> {
          const attempts: Array<OutpostAttempt> = [];
          let next: string | undefined;
          do {
            const page: typeof OutpostAttemptPage.Type = yield* client.json(
              {
                operation: "listAttempts",
                method: "GET",
                path: ["attempts"],
                query: {
                  tenant_id: ref.tenantId,
                  event_id: ref.messageId,
                  destination_id: endpointId,
                  include: "response_data",
                  limit: OUTPOST_PAGE_SIZE,
                  next,
                },
              },
              OutpostAttemptPage,
            );
            attempts.push(...page.models);
            next = page.pagination.next ?? undefined;
          } while (next !== undefined);
          return attempts.toSorted((left, right) =>
            DateTime.Order(left.time, right.time),
          );
        },
        (self) => Effect.mapError(self, toStoreError),
      );

      const listDeliveries = Effect.fn("Webhooks.listDeliveries")(function* (
        ref: MessageRef,
      ) {
        const [event, attempts] = yield* Effect.all(
          [getEvent(ref), attemptsOf(ref)],
          { concurrency: 2 },
        );
        const message = toMessage(ref.tenantId, event);
        return endpointIds(event.matched_destination_ids ?? []).map((id) =>
          toDelivery(message, id, attempts),
        );
      });

      const sendRaw = Effect.fn("Webhooks.send")(function* (
        input: SendRawInput,
      ) {
        const now = yield* DateTime.now;
        const { type, json, body } = yield* encodePayload(input, now);
        const message: Message = {
          id: MessageId.make(`msg_${yield* makeId(input.idempotencyKey)}`),
          tenantId: input.tenantId,
          type,
          body,
          idempotencyKey: input.idempotencyKey ?? null,
          createdAt: now,
        };
        const published = yield* client
          .json(
            {
              operation: "publish",
              method: "POST",
              path: ["publish"],
              body: {
                id: message.id,
                tenant_id: input.tenantId,
                topic: type,
                time: DateTime.formatIso(now),
                data: json,
              },
              repeatable: true,
            },
            OutpostPublished,
          )
          .pipe(Effect.mapError(toStoreError));
        const duplicate =
          published.duplicate && input.idempotencyKey !== undefined;
        const original = duplicate
          ? yield* getEvent({
              tenantId: input.tenantId,
              messageId: message.id,
            }).pipe(
              Effect.map((event) => ({
                ...toMessage(input.tenantId, event),
                idempotencyKey: message.idempotencyKey,
              })),
              Effect.catchTag("MessageNotFound", () => Effect.succeed(message)),
            )
          : message;
        return {
          message: original,
          deliveries: endpointIds(published.destination_ids).map((id) =>
            pendingDelivery(original, id, original.createdAt),
          ),
          duplicate,
        };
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
          const url = yield* validateEndpointUrl(input.url, deliveryOptions);
          const secret = yield* makeSecret;
          const id = EndpointId.make(`ep_${yield* random.ulid}`);
          yield* client
            .run({
              operation: "createTenant",
              method: "PUT",
              path: ["tenants", input.tenantId],
              body: {},
              repeatable: true,
            })
            .pipe(Effect.mapError(toStoreError));
          const destination = yield* client
            .json(
              {
                operation: "createEndpoint",
                method: "POST",
                path: ["tenants", input.tenantId, "destinations"],
                body: {
                  id,
                  type: "webhook",
                  topics: toTopics(input.events ?? ["*"]),
                  config: { url },
                  credentials: { secret: Redacted.value(secret) },
                  ...(input.description
                    ? { metadata: { description: input.description } }
                    : {}),
                },
              },
              OutpostDestination,
            )
            .pipe(Effect.mapError(toStoreError));
          return { endpoint: toEndpoint(input.tenantId, destination), secret };
        }),
        getEndpoint: Effect.fn("Webhooks.getEndpoint")((ref) =>
          getDestination(ref).pipe(
            Effect.map((destination) => toEndpoint(ref.tenantId, destination)),
          ),
        ),
        listEndpoints: Effect.fn("Webhooks.listEndpoints")(
          (tenantId: TenantId) =>
            client
              .json(
                {
                  operation: "listEndpoints",
                  method: "GET",
                  path: ["tenants", tenantId, "destinations"],
                },
                OutpostDestinations,
              )
              .pipe(
                Effect.map((destinations) =>
                  destinations
                    .filter(
                      ({ id, type }) =>
                        type === "webhook" && id.startsWith("ep_"),
                    )
                    .map((destination) => toEndpoint(tenantId, destination)),
                ),
                onStatus(404, () => Effect.succeed([])),
              ),
        ),
        updateEndpoint: Effect.fn("Webhooks.updateEndpoint")(function* (input) {
          const { url, description, events, disabled } = input;
          const ref = {
            tenantId: input.tenantId,
            endpointId: input.endpointId,
          };
          const validUrl =
            url === undefined
              ? undefined
              : yield* validateEndpointUrl(url, deliveryOptions);
          if (
            validUrl !== undefined ||
            description !== undefined ||
            events !== undefined
          ) {
            yield* endpointRequest(
              ref.endpointId,
              {
                operation: "updateEndpoint",
                method: "PATCH",
                path: destinationPath(ref),
                body: {
                  type: "webhook",
                  ...(validUrl === undefined
                    ? {}
                    : { config: { url: validUrl } }),
                  ...(description === undefined
                    ? {}
                    : { metadata: { description } }),
                  ...(events === undefined ? {} : { topics: toTopics(events) }),
                },
                repeatable: true,
              },
              OutpostDestination,
            );
          }
          if (disabled !== undefined) {
            yield* endpointRequest(
              ref.endpointId,
              {
                operation: disabled ? "disableEndpoint" : "enableEndpoint",
                method: "PUT",
                path: destinationPath(ref, disabled ? "disable" : "enable"),
                repeatable: true,
              },
              OutpostDestination,
            );
          }
          return toEndpoint(ref.tenantId, yield* getDestination(ref));
        }),
        deleteEndpoint: Effect.fn("Webhooks.deleteEndpoint")((ref) =>
          client
            .run({
              operation: "deleteEndpoint",
              method: "DELETE",
              path: destinationPath(ref),
            })
            .pipe(
              onStatus(404, () =>
                Effect.fail(
                  new EndpointNotFound({ endpointId: ref.endpointId }),
                ),
              ),
            ),
        ),
        getSecret,
        rotateSecret: Effect.fn("Webhooks.rotateSecret")(function* (ref) {
          const previous = yield* getSecret(ref);
          const secret = yield* makeSecret;
          const expires = DateTime.addDuration(
            yield* DateTime.now,
            Duration.fromInputUnsafe(deliveryOptions.secretOverlap),
          );
          yield* endpointRequest(
            ref.endpointId,
            {
              operation: "rotateSecret",
              method: "PATCH",
              path: destinationPath(ref),
              body: {
                type: "webhook",
                credentials: {
                  secret: Redacted.value(secret),
                  previous_secret: Redacted.value(previous),
                  previous_secret_invalid_at: DateTime.formatIso(expires),
                },
              },
            },
            OutpostDestination,
          );
          return secret;
        }),
        getMessage: Effect.fn("Webhooks.getMessage")((ref) =>
          getEvent(ref).pipe(
            Effect.map((event) => toMessage(ref.tenantId, event)),
          ),
        ),
        listMessages: Effect.fn("Webhooks.listMessages")(function* ({
          tenantId,
          limit,
          before,
        }) {
          const cursor =
            before === undefined
              ? undefined
              : yield* getEvent({ tenantId, messageId: before }).pipe(
                  Effect.catchTag("MessageNotFound", () =>
                    Effect.succeed(undefined),
                  ),
                );
          if (before !== undefined && cursor === undefined) {
            return [];
          }
          const { models } = yield* client
            .json(
              {
                operation: "listMessages",
                method: "GET",
                path: ["events"],
                query: {
                  tenant_id: tenantId,
                  limit:
                    cursor === undefined ? limit : limit + OUTPOST_TIE_MARGIN,
                  "time[lte]":
                    cursor === undefined
                      ? undefined
                      : DateTime.formatIso(cursor.time),
                },
              },
              OutpostEventPage,
            )
            .pipe(Effect.mapError(toStoreError));
          const start = models.findIndex(({ id }) => id === before) + 1;
          return models
            .slice(start, start + limit)
            .filter(({ id }) => id.startsWith("msg_"))
            .map((event) => toMessage(tenantId, event));
        }),
        listDeliveries,
        listAttempts: Effect.fn("Webhooks.listAttempts")(function* ({
          tenantId,
          deliveryId,
        }) {
          const parts = splitDeliveryId(deliveryId);
          if (Option.isNone(parts)) {
            return yield* new DeliveryNotFound({ deliveryId });
          }
          const { messageId, endpointId } = parts.value;
          const attempts = yield* attemptsOf(
            { tenantId, messageId },
            endpointId,
          );
          if (attempts.length === 0) {
            return yield* new DeliveryNotFound({ deliveryId });
          }
          return attempts.map(toAttempt(deliveryId));
        }),
        replay: Effect.fn("Webhooks.replay")(function* ({
          tenantId,
          deliveryId,
        }) {
          const notFound = () =>
            Effect.fail(new DeliveryNotFound({ deliveryId }));
          const parts = splitDeliveryId(deliveryId);
          if (Option.isNone(parts)) {
            return yield* notFound();
          }
          const { messageId, endpointId } = parts.value;
          const deliveries = yield* listDeliveries({
            tenantId,
            messageId,
          }).pipe(Effect.catchTag("MessageNotFound", notFound));
          const delivery = deliveries.find(({ id }) => id === deliveryId);
          if (delivery === undefined) {
            return yield* notFound();
          }
          yield* client
            .run({
              operation: "retry",
              method: "POST",
              path: ["retry"],
              body: { event_id: messageId, destination_id: endpointId },
            })
            .pipe(onStatus(404, notFound));
          return {
            ...delivery,
            status: "pending" as const,
            nextAttemptAt: yield* DateTime.now,
          };
        }),
        recover: Effect.succeed(0),
      });
    }),
  ).pipe(
    Layer.provide([
      FetchHttpClient.layer,
      Digest.layerWebCrypto,
      SecureRandom.layerWebCrypto,
    ]),
  );
