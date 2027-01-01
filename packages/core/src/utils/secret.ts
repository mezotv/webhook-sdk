import { Effect, Redacted, Result } from "effect";
import { Base64 } from "effect/encoding";
import {
  MAX_SECRET_BYTES,
  MIN_SECRET_BYTES,
  SECRET_PREFIX,
} from "../constants/signature.ts";
import { InvalidSecret } from "../errors/signature.ts";

export const encodeSecret = (bytes: Uint8Array): Redacted.Redacted<string> =>
  Redacted.make(`${SECRET_PREFIX}${Base64.encode(bytes)}`);

export const decodeSecret = (
  secret: Redacted.Redacted<string>,
): Effect.Effect<Uint8Array, InvalidSecret> => {
  const value = Redacted.value(secret);
  const decoded = Base64.decode(
    value.startsWith(SECRET_PREFIX) ? value.slice(SECRET_PREFIX.length) : value,
  );
  if (Result.isFailure(decoded)) {
    return new InvalidSecret({ message: "The secret is not valid base64" });
  }
  const size = decoded.success.length;
  return size < MIN_SECRET_BYTES || size > MAX_SECRET_BYTES
    ? new InvalidSecret({
        message: `The secret must decode to ${MIN_SECRET_BYTES} to ${MAX_SECRET_BYTES} bytes`,
      })
    : Effect.succeed(decoded.success);
};
