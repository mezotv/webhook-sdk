import type { AttemptResult, Outage } from "@/types/retries";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const RETRY_DELAYS_SECONDS = [
  5,
  5 * MINUTE,
  30 * MINUTE,
  2 * HOUR,
  5 * HOUR,
  10 * HOUR,
  14 * HOUR,
  20 * HOUR,
  24 * HOUR,
] as const;

export const OUTAGES: readonly Outage[] = [
  { label: "0 seconds", seconds: 0 },
  { label: "3 seconds", seconds: 3 },
  { label: "1 minute", seconds: MINUTE },
  { label: "20 minutes", seconds: 20 * MINUTE },
  { label: "2 hours", seconds: 2 * HOUR },
  { label: "6 hours", seconds: 6 * HOUR },
  { label: "12 hours", seconds: 12 * HOUR },
  { label: "1 day", seconds: DAY },
  { label: "2 days", seconds: 2 * DAY },
  { label: "3 days", seconds: 3 * DAY },
  { label: "4 days", seconds: 4 * DAY },
];

export const DEFAULT_OUTAGE_INDEX = 5;

export const ATTEMPT_RESULT_LABELS: Record<AttemptResult, string> = {
  refused: "503",
  delivered: "200",
  unused: "Not needed",
};
