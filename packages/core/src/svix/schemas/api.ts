import { Schema } from "effect";
import { EndpointId, EventType, MessageId } from "../../index.ts";

const Timestamp = Schema.DateTimeUtcFromString;
const Names = Schema.optionalKey(Schema.NullOr(Schema.Array(Schema.String)));

export const SvixEndpoint = Schema.Struct({
  id: EndpointId,
  url: Schema.String,
  description: Schema.String,
  disabled: Schema.optionalKey(Schema.Boolean),
  channels: Names,
  eventTypes: Names,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export interface SvixEndpoint extends Schema.Schema.Type<typeof SvixEndpoint> {}

export const SvixMessage = Schema.Struct({
  id: MessageId,
  eventType: EventType,
  eventId: Schema.optionalKey(Schema.NullOr(Schema.String)),
  payload: Schema.Json,
  timestamp: Timestamp,
});
export interface SvixMessage extends Schema.Schema.Type<typeof SvixMessage> {}

export const SvixDestination = Schema.Struct({
  ...SvixEndpoint.fields,
  status: Schema.Int,
  nextAttempt: Schema.optionalKey(Schema.NullOr(Timestamp)),
});
export interface SvixDestination extends Schema.Schema.Type<
  typeof SvixDestination
> {}

export const SvixAttempt = Schema.Struct({
  endpointId: EndpointId,
  msgId: MessageId,
  response: Schema.String,
  responseStatusCode: Schema.Int,
  responseDurationMs: Schema.Int,
  status: Schema.Int,
  timestamp: Timestamp,
});
export interface SvixAttempt extends Schema.Schema.Type<typeof SvixAttempt> {}

export const SvixSecret = Schema.Struct({
  key: Schema.RedactedFromValue(Schema.String),
});

const page = <S extends Schema.Top>(item: S) =>
  Schema.Struct({
    data: Schema.Array(item),
    iterator: Schema.NullOr(Schema.String),
    done: Schema.Boolean,
  });

export const SvixEndpointPage = page(SvixEndpoint);
export const SvixMessagePage = page(SvixMessage);
export const SvixDestinationPage = page(SvixDestination);
export const SvixAttemptPage = page(SvixAttempt);
