import type { Duration } from "effect";

export interface DeliveryOptions {
  readonly retrySchedule: ReadonlyArray<Duration.Input>;
  readonly jitter: number;
  readonly timeout: Duration.Input;
  readonly responseBodyLimit: number;
  readonly secretOverlap: Duration.Input;
  readonly recoveryGrace: Duration.Input;
  readonly recoveryInterval: Duration.Input;
  readonly allowPrivateNetworks: boolean;
  readonly userAgent: string;
}
