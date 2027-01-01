import { Authorization, Unauthorized } from "@webhook-sdk/core/api";
import { Effect, Layer, Redacted } from "effect";
import { Digest } from "effect/crypto";
import { ServerConfig } from "../config/server.ts";
import { timingSafeEqual } from "node:crypto";

export const AuthorizationLive = Layer.effect(
  Authorization,
  Effect.gen(function* () {
    const { apiKey } = yield* ServerConfig;
    const digest = yield* Digest.Digest;
    const hash = (value: Redacted.Redacted<string>) =>
      digest
        .digest(Digest.sha256, new TextEncoder().encode(Redacted.value(value)))
        .pipe(Effect.orDie);
    const expected = yield* hash(apiKey);
    return Authorization.of({
      bearer: Effect.fn(function* (httpEffect, { credential }) {
        if (!timingSafeEqual(yield* hash(credential), expected)) {
          return yield* new Unauthorized({
            message: "Missing or invalid API key",
          });
        }
        return yield* httpEffect;
      }),
    });
  }),
).pipe(Layer.provide(Digest.layerWebCrypto));
