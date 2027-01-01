import { Schema } from "effect";
import { StoreError } from "../../index.ts";

export class HostedError extends Schema.TaggedError<HostedError>()(
  "HostedError",
  {
    provider: Schema.String,
    operation: Schema.String,
    status: Schema.NullOr(Schema.Int),
    message: Schema.String,
    cause: Schema.optionalKey(Schema.Defect()),
  },
) {}

export const toStoreError = (error: HostedError) =>
  new StoreError({ operation: error.operation, cause: error });
