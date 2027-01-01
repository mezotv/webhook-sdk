import { defaultDeliveryOptions, deliveryOptions } from "@webhook-sdk/core";
import { Duration, Effect, Layer, Option } from "effect";
import { DeliveryConfig } from "../config/server.ts";

export const DeliveryOptionsLive = Layer.unwrap(
  Effect.gen(function* () {
    const config = yield* DeliveryConfig;
    return deliveryOptions({
      allowPrivateNetworks: config.allowPrivateNetworks,
      recoveryGrace: Duration.millis(config.recoveryGraceMs),
      recoveryInterval: Duration.millis(config.recoveryIntervalMs),
      timeout: Duration.millis(config.timeoutMs),
      retrySchedule: Option.match(config.retryDelaysMs, {
        onNone: () => defaultDeliveryOptions.retrySchedule,
        onSome: (delays) => delays.map((delay) => Duration.millis(delay)),
      }),
    });
  }),
);
