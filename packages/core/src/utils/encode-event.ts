import { type DateTime, Effect, Schema } from "effect";
import { InvalidPayload } from "../errors/webhooks.ts";
import { EventType, WebhookPayload } from "../schemas/message.ts";
import type { AnyWebhookEvent } from "../types/event.ts";
import type { SendRawInput } from "../types/webhooks.ts";

const encodeBody = Schema.encodeEffect(Schema.fromJsonString(WebhookPayload));
const encodeJson = Schema.encodeEffect(WebhookPayload);

const invalid = (type: string) => (error: { readonly message: string }) =>
  new InvalidPayload({ type, message: error.message });

export const encodeEventData = <Event extends AnyWebhookEvent>(
  event: Event,
  data: Event["data"]["Type"],
) =>
  Schema.encodeUnknownEffect(Schema.toCodecJson(event.data))(data).pipe(
    Effect.mapError(invalid(event.type)),
  );

export const encodePayload = (
  input: Pick<SendRawInput, "type" | "data">,
  timestamp: DateTime.Utc,
) =>
  Effect.gen(function* () {
    const type = yield* Schema.decodeEffect(EventType)(input.type);
    const data = yield* Schema.decodeUnknownEffect(Schema.Json)(input.data);
    const payload = { type, timestamp, data };
    return {
      type,
      json: yield* encodeJson(payload),
      body: yield* encodeBody(payload),
    };
  }).pipe(Effect.mapError(invalid(input.type)));
