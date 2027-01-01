import { DELAY_BUCKETS_SECONDS } from "../constants/delays.ts";

export const delayBucket = (delayMs: number): number | null => {
  if (delayMs <= 0) {
    return null;
  }
  return (
    DELAY_BUCKETS_SECONDS.findLast((bucket) => bucket * 1000 <= delayMs) ??
    DELAY_BUCKETS_SECONDS[0]
  );
};
