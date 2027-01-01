import { DateTime, Duration, Effect, Layer, Option, Schema } from "effect";
import { Digest, SecureRandom } from "effect/crypto";
import { FetchHttpClient } from "effect/http";
import {
  DeliveryInProgress,
  DeliveryNotFound,
  DeliveryOptions,
  EndpointNotFound,
  MessageNotFound,
  type MessageRef,
  type SendRawInput,
  type TenantId,
  Webhooks,
} from "../../index.ts";
import { type HostedError, toStoreError } from "../../hosted/errors/hosted.ts";
import type { HostedRequest } from "../../hosted/types/client.ts";
import { makeHostedClient } from "../../hosted/utils/client.ts";
import { splitDeliveryId } from "../../hosted/utils/delivery-id.ts";
import { makeIdempotentId } from "../../hosted/utils/idempotent-id.ts";
import { onStatus } from "../../hosted/utils/recover-status.ts";
import { encodeEventData, encodePayload } from "../../utils/encode-event.ts";
import { validateEndpointUrl } from "../../utils/endpoint-url.ts";
import { SVIX_MAX_GRACE_SECONDS, SVIX_PAGE_SIZE } from "../constants/svix.ts";
import {
  type SvixAttempt,
  SvixAttemptPage,
  SvixDestinationPage,
  SvixEndpoint,
  SvixEndpointPage,
  SvixMessage,
  SvixMessagePage,
  SvixSecret,
} from "../schemas/api.ts";
import type { SvixOptions } from "../types/options.ts";
import type { SvixPage } from "../types/page.ts";
import { svixBaseUrl } from "../utils/base-url.ts";
import {
  toAttempt,
  toDelivery,
  toEndpoint,
  toMessage,
} from "../utils/convert.ts";
import {
  endpointFilters,
  exactEvents,
  messageChannels,
} from "../utils/filters.ts";

export const svix = (options: SvixOptions): Layer.Layer<Webhooks> =>
  Layer.effect(
    Webhooks,
    Effect.gen(function* () {
      const client = yield* makeHostedClient({
        provider: "Svix",
        baseUrl: svixBaseUrl(options),
        token: options.token,
      });
      const makeId = yield* makeIdempotentId;
      const deliveryOptions = yield* DeliveryOptions;
      const app = (tenantId: TenantId, ...path: ReadonlyArray<string>) => [
        "api",
        "v1",
        "app",
        tenantId,
        ...path,
      ];

      const all = Effect.fnUntraced(function* <A, I>(
        request: HostedRequest,
        schema: Schema.Codec<SvixPage<A>, I>,
      ): Effect.fn.Return<ReadonlyArray<A>, HostedError> {
        const items: Array<A> = [];
        let iterator: string | undefined;
        while (true) {
          const page = yield* client.json(
            {
              ...request,
              query: { ...request.query, limit: SVIX_PAGE_SIZE, iterator },
            },
            schema,
          );
          items.push(...page.data);
          if (page.done || page.iterator === null) {
            return items;
          }
          iterator = page.iterator;
        }
      });

      const registerEvents = (events: ReadonlyArray<string>) =>
        Effect.forEach(
          events,
          (name) =>
            client
              .run({
                operation: "createEventType",
                method: "POST",
                path: ["api", "v1", "event-type"],
                body: { name, description: name },
              })
              .pipe(onStatus(409, () => Effect.void)),
          { concurrency: 5, discard: true },
        );

      const getMessage = Effect.fn("Webhooks.getMessage")(function* (
        ref: MessageRef,
      ) {
        const message = yield* client
          .json(
            {
              operation: "getMessage",
              method: "GET",
              path: app(ref.tenantId, "msg", ref.messageId),
            },
            SvixMessage,
          )
          .pipe(
            onStatus(404, () =>
              Effect.fail(new MessageNotFound({ messageId: ref.messageId })),
            ),
          );
        return toMessage(ref.tenantId, message);
      });

      const attemptsOf = (
        ref: MessageRef,
        query: HostedRequest["query"] = {},
      ) =>
        all<SvixAttempt, typeof SvixAttemptPage.Encoded>(
          {
            operation: "listAttempts",
            method: "GET",
            path: app(ref.tenantId, "attempt", "msg", ref.messageId),
            query,
          },
          SvixAttemptPage,
        ).pipe(
          Effect.map((attempts) =>
            attempts.toSorted((left, right) =>
              DateTime.Order(left.timestamp, right.timestamp),
            ),
          ),
          Effect.mapError(toStoreError),
        );

      const listDeliveries = Effect.fn("Webhooks.listDeliveries")(function* (
        ref: MessageRef,
      ) {
        const message = yield* getMessage(ref);
        const [destinations, attempts] = yield* Effect.all(
          [
            all(
              {
                operation: "listDestinations",
                method: "GET",
                path: app(ref.tenantId, "msg", ref.messageId, "endpoint"),
              },
              SvixDestinationPage,
            ).pipe(Effect.mapError(toStoreError)),
            attemptsOf(ref),
          ],
          { concurrency: 2 },
        );
        return destinations.map((destination) =>
          toDelivery(message, destination, attempts),
        );
      });

      const sendRaw = Effect.fn("Webhooks.send")(function* (
        input: SendRawInput,
      ) {
        const now = yield* DateTime.now;
        const { type, json } = yield* encodePayload(input, now);
        const eventId = yield* makeId(input.idempotencyKey);
        const duplicate = client
          .json(
            {
              operation: "getMessage",
              method: "GET",
              path: app(input.tenantId, "msg", eventId),
            },
            SvixMessage,
          )
          .pipe(Effect.mapError(toStoreError));
        const sent = yield* client
          .json(
            {
              operation: "createMessage",
              method: "POST",
              path: app(input.tenantId, "msg"),
              body: {
                eventType: type,
                eventId,
                payload: json,
                channels: messageChannels(type),
                application: { name: input.tenantId, uid: input.tenantId },
              },
              repeatable: true,
            },
            SvixMessage,
          )
          .pipe(
            Effect.map((message) => ({ message, existed: false })),
            onStatus(409, () =>
              Effect.map(duplicate, (message) => ({ message, existed: true })),
            ),
          );
        return {
          message: toMessage(
            input.tenantId,
            sent.message,
            input.idempotencyKey ?? null,
          ),
          deliveries: [],
          duplicate: sent.existed && input.idempotencyKey !== undefined,
        };
      });

      const findEndpoint = Effect.fnUntraced(function* (
        request: HostedRequest,
        tenantId: TenantId,
        endpointId: EndpointNotFound["endpointId"],
      ) {
        const endpoint = yield* client
          .json(request, SvixEndpoint)
          .pipe(
            onStatus(404, () =>
              Effect.fail(new EndpointNotFound({ endpointId })),
            ),
          );
        return toEndpoint(tenantId, endpoint);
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
          const events = input.events ?? ["*"];
          yield* client
            .run({
              operation: "createApplication",
              method: "POST",
              path: ["api", "v1", "app"],
              query: { get_if_exists: "true" },
              body: { name: input.tenantId, uid: input.tenantId },
              repeatable: true,
            })
            .pipe(Effect.mapError(toStoreError));
          yield* registerEvents(exactEvents(events));
          const created = yield* client
            .json(
              {
                operation: "createEndpoint",
                method: "POST",
                path: app(input.tenantId, "endpoint"),
                body: {
                  url,
                  description: input.description ?? "",
                  ...endpointFilters(events),
                },
              },
              SvixEndpoint,
            )
            .pipe(Effect.mapError(toStoreError));
          const { key } = yield* client
            .json(
              {
                operation: "getSecret",
                method: "GET",
                path: app(input.tenantId, "endpoint", created.id, "secret"),
              },
              SvixSecret,
            )
            .pipe(Effect.mapError(toStoreError));
          return { endpoint: toEndpoint(input.tenantId, created), secret: key };
        }),
        getEndpoint: Effect.fn("Webhooks.getEndpoint")(
          ({ tenantId, endpointId }) =>
            findEndpoint(
              {
                operation: "getEndpoint",
                method: "GET",
                path: app(tenantId, "endpoint", endpointId),
              },
              tenantId,
              endpointId,
            ),
        ),
        listEndpoints: Effect.fn("Webhooks.listEndpoints")((tenantId) =>
          all(
            {
              operation: "listEndpoints",
              method: "GET",
              path: app(tenantId, "endpoint"),
            },
            SvixEndpointPage,
          ).pipe(
            Effect.map((endpoints) =>
              endpoints.map((endpoint) => toEndpoint(tenantId, endpoint)),
            ),
            onStatus(404, () => Effect.succeed([])),
          ),
        ),
        updateEndpoint: Effect.fn("Webhooks.updateEndpoint")(function* (input) {
          const { tenantId, endpointId, url, description, events, disabled } =
            input;
          const validUrl =
            url === undefined
              ? undefined
              : yield* validateEndpointUrl(url, deliveryOptions);
          if (events !== undefined) {
            yield* registerEvents(exactEvents(events));
          }
          return yield* findEndpoint(
            {
              operation: "updateEndpoint",
              method: "PATCH",
              path: app(tenantId, "endpoint", endpointId),
              body: {
                ...(validUrl === undefined ? {} : { url: validUrl }),
                ...(description === undefined
                  ? {}
                  : { description: description ?? "" }),
                ...(disabled === undefined ? {} : { disabled }),
                ...(events === undefined ? {} : endpointFilters(events)),
              },
              repeatable: true,
            },
            tenantId,
            endpointId,
          );
        }),
        deleteEndpoint: Effect.fn("Webhooks.deleteEndpoint")(
          ({ tenantId, endpointId }) =>
            client
              .run({
                operation: "deleteEndpoint",
                method: "DELETE",
                path: app(tenantId, "endpoint", endpointId),
              })
              .pipe(
                onStatus(404, () =>
                  Effect.fail(new EndpointNotFound({ endpointId })),
                ),
              ),
        ),
        getSecret: Effect.fn("Webhooks.getSecret")(({ tenantId, endpointId }) =>
          client
            .json(
              {
                operation: "getSecret",
                method: "GET",
                path: app(tenantId, "endpoint", endpointId, "secret"),
              },
              SvixSecret,
            )
            .pipe(
              Effect.map(({ key }) => key),
              onStatus(404, () =>
                Effect.fail(new EndpointNotFound({ endpointId })),
              ),
            ),
        ),
        rotateSecret: Effect.fn("Webhooks.rotateSecret")(function* ({
          tenantId,
          endpointId,
        }) {
          const path = app(tenantId, "endpoint", endpointId, "secret");
          const notFound = () =>
            Effect.fail(new EndpointNotFound({ endpointId }));
          const overlap = Duration.toSeconds(
            Duration.fromInputUnsafe(deliveryOptions.secretOverlap),
          );
          yield* client
            .run({
              operation: "rotateSecret",
              method: "POST",
              path: [...path, "rotate"],
              body: {
                gracePeriodSeconds: Math.min(
                  SVIX_MAX_GRACE_SECONDS,
                  Math.round(overlap),
                ),
              },
            })
            .pipe(onStatus(404, notFound));
          const { key } = yield* client
            .json({ operation: "getSecret", method: "GET", path }, SvixSecret)
            .pipe(onStatus(404, notFound));
          return key;
        }),
        getMessage,
        listMessages: Effect.fn("Webhooks.listMessages")(
          ({ tenantId, limit, before }) =>
            client
              .json(
                {
                  operation: "listMessages",
                  method: "GET",
                  path: app(tenantId, "msg"),
                  query: { limit, iterator: before },
                },
                SvixMessagePage,
              )
              .pipe(
                Effect.map(({ data }) =>
                  data.map((message) => toMessage(tenantId, message)),
                ),
                onStatus(404, () => Effect.succeed([])),
              ),
        ),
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
            { endpoint_id: endpointId },
          );
          if (attempts.length === 0) {
            return yield* new DeliveryNotFound({ deliveryId });
          }
          return attempts.map(toAttempt);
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
          if (delivery.status === "delivering") {
            return yield* new DeliveryInProgress({ deliveryId });
          }
          yield* client
            .run({
              operation: "resend",
              method: "POST",
              path: app(
                tenantId,
                "msg",
                messageId,
                "endpoint",
                endpointId,
                "resend",
              ),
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
