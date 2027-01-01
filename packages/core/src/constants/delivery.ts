export const RETRY_SCHEDULE = [
  "5 seconds",
  "5 minutes",
  "30 minutes",
  "2 hours",
  "5 hours",
  "10 hours",
  "14 hours",
  "20 hours",
  "24 hours",
] as const;

export const RETRY_AFTER_LIMIT_MS = 24 * 60 * 60 * 1000;
export const EARLY_JOB_TOLERANCE_MS = 250;
export const LEASE_MARGIN_MS = 30_000;
export const FAN_OUT_CONCURRENCY = 16;
export const RECOVERY_BATCH_SIZE = 200;
