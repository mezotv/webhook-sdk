import { Effect, Redacted } from "effect";
import { Digest, Mac } from "effect/crypto";
import { Base64Url } from "effect/encoding";
import { Jwk, Jwt } from "effect/jose";
import { InvalidQstashRequest } from "../errors/qstash.ts";
import { QstashClaims } from "../schemas/claims.ts";
import type { QstashDelivery, QstashOptions } from "../types/options.ts";

const importKey = (key: Redacted.Redacted<string>) =>
  Jwk.importSecret(
    Redacted.make({
      kty: "oct" as const,
      k: Base64Url.encode(Redacted.value(key)),
    }),
    "HS256",
  ).pipe(Effect.orDie);

export const makeVerifier = Effect.fnUntraced(function* (
  options: QstashOptions,
) {
  const digest = yield* Digest.Digest;
  const mac = yield* Mac.Mac;
  const keys = yield* Effect.forEach(
    [options.currentSigningKey, options.nextSigningKey],
    importKey,
  );

  return Effect.fnUntraced(function* ({ signature, body }: QstashDelivery) {
    if (!signature) {
      return yield* new InvalidQstashRequest({ reason: "missing_signature" });
    }
    const { claims } = yield* Effect.firstSuccessOf(
      keys.map((key) =>
        Jwt.verify(QstashClaims, signature, key, {
          issuer: "Upstash",
          subject: options.destination,
          clockTolerance: "5 seconds",
          requiredClaims: ["exp", "nbf"],
        }),
      ),
    ).pipe(
      Effect.provideService(Mac.Mac, mac),
      Effect.mapError(
        () => new InvalidQstashRequest({ reason: "invalid_signature" }),
      ),
    );
    const hash = yield* digest
      .digest(Digest.sha256, new TextEncoder().encode(body))
      .pipe(Effect.orDie);
    if (claims.body.replace(/=+$/, "") !== Base64Url.encode(hash)) {
      return yield* new InvalidQstashRequest({ reason: "invalid_signature" });
    }
  });
});
