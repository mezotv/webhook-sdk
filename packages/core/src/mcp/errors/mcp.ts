import { Schema } from "effect";

export class McpEmitError extends Schema.TaggedError<McpEmitError>()(
  "McpEmitError",
  { event: Schema.String, cause: Schema.Defect() },
) {}
