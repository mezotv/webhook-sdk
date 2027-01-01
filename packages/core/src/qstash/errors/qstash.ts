import { Schema } from "effect";

export class InvalidQstashRequest extends Schema.TaggedError<InvalidQstashRequest>()(
  "InvalidQstashRequest",
  {
    reason: Schema.Literals([
      "missing_signature",
      "invalid_signature",
      "invalid_body",
    ]),
  },
  { httpApiStatus: 401 },
) {}
