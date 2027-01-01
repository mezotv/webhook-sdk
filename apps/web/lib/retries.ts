import { RETRY_DELAYS_SECONDS } from "@/constants/retries";
import type { Attempt } from "@/types/retries";

const UNITS = [
  ["d", 86_400],
  ["h", 3600],
  ["min", 60],
  ["s", 1],
] as const;

export function formatElapsed(seconds: number) {
  if (seconds === 0) {
    return "Right away";
  }
  let rest = seconds;
  const parts: string[] = [];
  for (const [unit, size] of UNITS) {
    const amount = Math.floor(rest / size);
    rest -= amount * size;
    if (amount > 0 && !(unit === "s" && seconds >= 1800)) {
      parts.push(`${amount} ${unit}`);
    }
  }
  return parts.join(" ");
}

export function simulateOutage(outageSeconds: number): readonly Attempt[] {
  let elapsed = 0;
  let delivered = false;
  return [0, ...RETRY_DELAYS_SECONDS].map((delay, index) => {
    elapsed += delay;
    const unused = delivered;
    delivered ||= elapsed >= outageSeconds;
    return {
      number: index + 1,
      elapsed: formatElapsed(elapsed),
      result: unused ? "unused" : delivered ? "delivered" : "refused",
    };
  });
}

export function describeOutage(attempts: readonly Attempt[]) {
  const delivered = attempts.find(({ result }) => result === "delivered");
  if (delivered === undefined) {
    return `All ${attempts.length} attempts failed. Replay the delivery once the endpoint is back.`;
  }
  return delivered.number === 1
    ? "Delivered on the first attempt."
    : `Delivered on attempt ${delivered.number}, ${delivered.elapsed} after the first.`;
}
