import {
  Delivery,
  DeliveryAttempt,
  Endpoint,
  EndpointSecrets,
  Message,
} from "../../index.ts";
import { Schema } from "effect";

const Timestamp = Schema.DateTimeUtcFromDate;

export const EndpointRow = Schema.Struct({
  ...Endpoint.fields,
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export const SecretsRow = Schema.Struct({
  ...EndpointSecrets.fields,
  previousExpiresAt: Schema.NullOr(Timestamp),
});

export const MessageRow = Schema.Struct({
  ...Message.fields,
  createdAt: Timestamp,
});

export const DeliveryRow = Schema.Struct({
  ...Delivery.fields,
  nextAttemptAt: Schema.NullOr(Timestamp),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});

export const AttemptRow = Schema.Struct({
  ...DeliveryAttempt.fields,
  attemptedAt: Timestamp,
});
