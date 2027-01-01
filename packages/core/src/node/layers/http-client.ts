import { NodeHttpClient } from "@effect/platform-node";
import { DeliveryOptions } from "../../index.ts";
import { Effect, Layer } from "effect";
import type { HttpClient } from "effect/http";
import { guardedLookup } from "../utils/guarded-lookup.ts";

export const nodeHttpClient: Layer.Layer<HttpClient.HttpClient> = Layer.unwrap(
  Effect.gen(function* () {
    const { allowPrivateNetworks } = yield* DeliveryOptions;
    return allowPrivateNetworks
      ? NodeHttpClient.layerUndici
      : NodeHttpClient.layerUndiciOptions({
          connect: { lookup: guardedLookup },
        });
  }),
);
