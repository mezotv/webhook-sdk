import { Context, Effect, Layer } from "effect";
import { Mac, SecureRandom } from "effect/crypto";
import { Base64 } from "effect/encoding";
import { SIGNATURE_VERSION } from "../constants/signature.ts";
import type { InvalidSecret } from "../errors/signature.ts";
import type { SignInput } from "../types/verifier.ts";
import { decodeSecret } from "../utils/secret.ts";

export class Signer extends Context.Service<
  Signer,
  {
    readonly sign: (input: SignInput) => Effect.Effect<string, InvalidSecret>;
    readonly verify: (
      input: SignInput & { readonly signature: string },
    ) => Effect.Effect<boolean, InvalidSecret>;
  }
>()("@webhook-sdk/core/Signer") {
  static readonly layer: Layer.Layer<Signer> = Layer.effect(
    Signer,
    Effect.gen(function* () {
      const mac = yield* Mac.Mac;
      const encoder = new TextEncoder();

      const tags = Effect.fnUntraced(function* (input: SignInput) {
        const content = encoder.encode(
          `${input.id}.${input.timestamp}.${input.body}`,
        );
        return yield* Effect.forEach(input.secrets, (secret) =>
          decodeSecret(secret).pipe(
            Effect.flatMap((bytes) =>
              Mac.key(Mac.hmacSha256, bytes).pipe(
                Effect.map((key) => ({ key, content })),
                Effect.orDie,
              ),
            ),
          ),
        );
      });

      return Signer.of({
        sign: Effect.fnUntraced(function* (input) {
          const keys = yield* tags(input);
          const signatures = yield* Effect.forEach(keys, ({ key, content }) =>
            mac.sign(key, content).pipe(Effect.orDie),
          );
          return signatures
            .map((tag) => `${SIGNATURE_VERSION},${Base64.encode(tag)}`)
            .join(" ");
        }),
        verify: Effect.fnUntraced(function* ({ signature, ...input }) {
          const keys = yield* tags(input);
          const candidates = signature
            .split(" ")
            .filter((part) => part.startsWith(`${SIGNATURE_VERSION},`))
            .map((part) =>
              Base64.decode(part.slice(SIGNATURE_VERSION.length + 1)),
            )
            .flatMap((result) =>
              result._tag === "Success" ? [result.success] : [],
            );
          for (const { key, content } of keys) {
            for (const candidate of candidates) {
              if (
                yield* mac.verify(key, candidate, content).pipe(Effect.orDie)
              ) {
                return true;
              }
            }
          }
          return false;
        }),
      });
    }),
  ).pipe(
    Layer.provide(
      Mac.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto)),
    ),
  );
}
