import { Effect } from "effect";
import { Digest, SecureRandom } from "effect/crypto";

const ID_LENGTH = 32;

export const makeIdempotentId = Effect.gen(function* () {
  const digest = yield* Digest.Digest;
  const random = yield* SecureRandom.SecureRandom;
  return (key: string | undefined): Effect.Effect<string> =>
    key === undefined
      ? random.ulid
      : digest
          .digestHex(Digest.sha256, new TextEncoder().encode(key))
          .pipe(Effect.map((hex) => hex.slice(0, ID_LENGTH)));
});
