import {
  Delivery,
  Endpoint,
  EventType,
  Message,
  MessageId,
} from "../../index.ts";
import { Schema } from "effect";

export const EndpointSecret = Schema.Struct({ secret: Schema.String });

export const CreatedEndpoint = Schema.Struct({
  endpoint: Endpoint,
  secret: Schema.String,
});

export const SendMessage = Schema.Struct({
  type: EventType,
  data: Schema.Json,
  idempotencyKey: Schema.optionalKey(
    Schema.NonEmptyString.check(Schema.isMaxLength(255)),
  ),
});

export const SentMessage = Schema.Struct({
  message: Message,
  deliveries: Schema.Array(Delivery),
  duplicate: Schema.Boolean,
});

export const ListMessagesQuery = {
  limit: Schema.optionalKey(
    Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 100 })),
  ),
  before: Schema.optionalKey(MessageId),
};
