import { Duration } from "effect";
import { RETRY_AFTER_LIMIT_MS } from "../constants/delivery.ts";
import type { DeliveryOptions } from "../types/options.ts";

export const parseRetryAfter = (
  value: string | undefined,
  now: number,
): number | null => {
  if (value === undefined || value.trim() === "") {
    return null;
  }
  const delay = /^\d+$/.test(value.trim())
    ? Number(value) * 1000
    : Date.parse(value) - now;
  return Number.isFinite(delay) && delay > 0
    ? Math.min(delay, RETRY_AFTER_LIMIT_MS)
    : null;
};

export const nextRetryDelay = (
  options: Pick<DeliveryOptions, "retrySchedule" | "jitter">,
  failures: number,
  random: number,
  retryAfterMs: number | null,
): number | null => {
  const scheduled = options.retrySchedule[failures - 1];
  if (scheduled === undefined) {
    return null;
  }
  const base = Duration.toMillis(Duration.fromInputUnsafe(scheduled));
  const jittered = Math.round(base * (1 + options.jitter * random));
  return Math.max(jittered, retryAfterMs ?? 0);
};
