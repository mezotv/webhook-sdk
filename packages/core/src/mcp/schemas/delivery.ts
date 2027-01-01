import { Schema } from "effect";

const Cursor = Schema.optionalKey(Schema.NullOr(Schema.String));

export const McpOccurrence = Schema.Struct({
  eventId: Schema.String,
  name: Schema.String,
  timestamp: Schema.DateTimeUtcFromString,
  data: Schema.Json,
  cursor: Cursor,
});

export const McpControl = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("verification"),
    challenge: Schema.String,
  }),
  Schema.Struct({ type: Schema.Literal("gap"), cursor: Cursor }),
  Schema.Struct({
    type: Schema.Literal("terminated"),
    error: Schema.Struct({
      code: Schema.Number,
      message: Schema.String,
      data: Schema.optionalKey(Schema.Json),
    }),
  }),
]);

export const McpDeliveryBody = Schema.Union([McpControl, McpOccurrence]);
