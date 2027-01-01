import { Schema } from "effect";

export class AlreadyProcessing extends Schema.TaggedError<AlreadyProcessing>()(
  "AlreadyProcessing",
  { source: Schema.String, id: Schema.String },
) {}

export class WebhookHandlerError extends Schema.TaggedError<WebhookHandlerError>()(
  "WebhookHandlerError",
  { type: Schema.String, cause: Schema.Defect() },
) {}
