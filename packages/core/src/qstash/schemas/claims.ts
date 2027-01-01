import { Schema } from "effect";

export const QstashClaims = Schema.Struct({
  iss: Schema.String,
  sub: Schema.String,
  exp: Schema.Number,
  nbf: Schema.Number,
  body: Schema.String,
});
