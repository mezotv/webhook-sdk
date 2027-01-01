import { DateTime, Effect, Schema } from "effect";
import {
  type AnyWebhookEvent,
  InvalidPayload,
  UnknownEventType,
  type VerifyInput,
  WebhookVerifier,
} from "../../index.ts";
import { readHeader } from "../../utils/headers.ts";
import { MCP_SUBSCRIPTION_HEADER } from "../constants/mcp.ts";
import { McpDeliveryBody } from "../schemas/delivery.ts";
import type { McpDelivery, McpEventDelivery } from "../types/delivery.ts";

const decodeBody = Schema.decodeEffect(Schema.fromJsonString(McpDeliveryBody));

const invalid = (type: string) => (error: { readonly message: string }) =>
  new InvalidPayload({ type, message: error.message });

export const receiveMcpEvent = Effect.fn("Mcp.receive")(function* <
  Event extends AnyWebhookEvent,
>(events: ReadonlyArray<Event>, input: VerifyInput) {
  const verifier = yield* WebhookVerifier;
  const { id, body } = yield* verifier.verify(input);
  const subscriptionId =
    readHeader(input.headers, MCP_SUBSCRIPTION_HEADER) ?? null;
  const delivery = yield* decodeBody(body).pipe(
    Effect.mapError(invalid("unknown")),
  );
  if ("type" in delivery) {
    switch (delivery.type) {
      case "verification":
        return {
          _tag: "Verification",
          id,
          subscriptionId,
          reply: { challenge: delivery.challenge },
        } satisfies McpDelivery<Event>;
      case "gap":
        return {
          _tag: "Gap",
          id,
          subscriptionId,
          cursor: delivery.cursor ?? null,
        } satisfies McpDelivery<Event>;
      case "terminated":
        return {
          _tag: "Terminated",
          id,
          subscriptionId,
          error: delivery.error,
        } satisfies McpDelivery<Event>;
    }
  }
  const event = events.find(({ type }) => type === delivery.name);
  if (event === undefined) {
    return yield* new UnknownEventType({ type: delivery.name });
  }
  const data = yield* Schema.decodeUnknownEffect(
    Schema.toCodecJson(event.data),
  )(delivery.data).pipe(Effect.mapError(invalid(event.type)));
  return {
    _tag: "Event",
    id,
    subscriptionId,
    type: event.type,
    eventId: delivery.eventId,
    timestamp: DateTime.toDate(delivery.timestamp),
    cursor: delivery.cursor ?? null,
    data,
  } as McpEventDelivery<Event>;
});
