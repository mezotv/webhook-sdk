import { Schema } from "effect";

export class InvalidSecret extends Schema.TaggedError<InvalidSecret>()(
  "InvalidSecret",
  {
    message: Schema.String,
  },
) {}

export class SignatureError extends Schema.TaggedError<SignatureError>()(
  "SignatureError",
  {
    reason: Schema.Literals([
      "missing_headers",
      "invalid_timestamp",
      "timestamp_out_of_tolerance",
      "no_matching_signature",
    ]),
  },
) {}

export class UnknownEventType extends Schema.TaggedError<UnknownEventType>()(
  "UnknownEventType",
  {
    type: Schema.String,
  },
) {}
