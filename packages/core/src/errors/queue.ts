import { Schema } from "effect";

export class QueueError extends Schema.TaggedError<QueueError>()("QueueError", {
  driver: Schema.String,
  operation: Schema.String,
  cause: Schema.Defect(),
}) {}
