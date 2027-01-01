import { Schema } from "effect";
import { EventType } from "../../index.ts";

const Timestamp = Schema.DateTimeUtcFromString;

export const OutpostDestination = Schema.Struct({
  id: Schema.String,
  type: Schema.String,
  topics: Schema.Union([Schema.Literal("*"), Schema.Array(Schema.String)]),
  disabled_at: Schema.optionalKey(Schema.NullOr(Timestamp)),
  created_at: Timestamp,
  updated_at: Schema.optionalKey(Timestamp),
  config: Schema.Struct({ url: Schema.optionalKey(Schema.String) }),
  credentials: Schema.optionalKey(
    Schema.Struct({
      secret: Schema.optionalKey(Schema.RedactedFromValue(Schema.String)),
    }),
  ),
  metadata: Schema.optionalKey(
    Schema.NullOr(Schema.Record(Schema.String, Schema.String)),
  ),
});
export interface OutpostDestination extends Schema.Schema.Type<
  typeof OutpostDestination
> {}

export const OutpostPublished = Schema.Struct({
  id: Schema.String,
  duplicate: Schema.Boolean,
  destination_ids: Schema.Array(Schema.String),
});

export const OutpostEvent = Schema.Struct({
  id: Schema.String,
  topic: EventType,
  time: Timestamp,
  data: Schema.Json,
  matched_destination_ids: Schema.optionalKey(
    Schema.NullOr(Schema.Array(Schema.String)),
  ),
});
export interface OutpostEvent extends Schema.Schema.Type<typeof OutpostEvent> {}

export const OutpostAttempt = Schema.Struct({
  destination_id: Schema.String,
  status: Schema.Literals(["success", "failed"]),
  time: Timestamp,
  code: Schema.String,
  latency_ms: Schema.optionalKey(Schema.NullOr(Schema.Int)),
  response_data: Schema.optionalKey(
    Schema.NullOr(Schema.Struct({ body: Schema.optionalKey(Schema.Json) })),
  ),
});
export interface OutpostAttempt extends Schema.Schema.Type<
  typeof OutpostAttempt
> {}

const page = <S extends Schema.Top>(item: S) =>
  Schema.Struct({
    models: Schema.Array(item),
    pagination: Schema.Struct({
      next: Schema.optionalKey(Schema.NullOr(Schema.String)),
    }),
  });

export const OutpostDestinations = Schema.Array(OutpostDestination);
export const OutpostEventPage = page(OutpostEvent);
export const OutpostAttemptPage = page(OutpostAttempt);
