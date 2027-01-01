import { Context, Layer } from "effect";
import { RETRY_SCHEDULE } from "../constants/delivery.ts";
import type { DeliveryOptions as Options } from "../types/options.ts";

export const defaultDeliveryOptions: Options = {
  retrySchedule: RETRY_SCHEDULE,
  jitter: 0.1,
  timeout: "15 seconds",
  responseBodyLimit: 4096,
  secretOverlap: "24 hours",
  recoveryGrace: "5 minutes",
  recoveryInterval: "1 minute",
  allowPrivateNetworks: false,
  userAgent: "webhook-sdk/0.1",
};

export const DeliveryOptions = Context.Reference<Options>(
  "@webhook-sdk/core/DeliveryOptions",
  {
    defaultValue: () => defaultDeliveryOptions,
  },
);

export const deliveryOptions = (
  options: Partial<Options>,
): Layer.Layer<never> =>
  Layer.succeed(DeliveryOptions, { ...defaultDeliveryOptions, ...options });
