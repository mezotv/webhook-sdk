"use client";

import { cn } from "cn";
import { useId, useMemo, useState } from "react";

import { Dither } from "@/components/landing/dither";
import {
  ATTEMPT_RESULT_LABELS,
  DEFAULT_OUTAGE_INDEX,
  OUTAGES,
} from "@/constants/retries";
import { describeOutage, simulateOutage } from "@/lib/retries";

export function RetryTimeline() {
  const inputId = useId();
  const [index, setIndex] = useState(DEFAULT_OUTAGE_INDEX);
  const outage = OUTAGES[index] ?? { label: "0 seconds", seconds: 0 };
  const attempts = useMemo(
    () => simulateOutage(outage.seconds),
    [outage.seconds],
  );

  return (
    <div className="bg-parcel text-parcel-ink relative isolate overflow-hidden rounded-[1.75rem] p-3 sm:p-5">
      <Dither
        back="--parcel"
        className="absolute inset-0 -z-10"
        front="--parcel-dither"
        shape="warp"
      />
      <div className="flex flex-col gap-4 px-3 pt-8 pb-10 sm:px-4 sm:pt-12 sm:pb-14">
        <label
          className="font-display text-display-xs flex flex-wrap justify-between gap-x-4"
          htmlFor={inputId}
        >
          <span>Their endpoint is down for</span>
          <span className="tabular-nums">{outage.label}</span>
        </label>
        <input
          aria-valuetext={outage.label}
          className="outage-slider"
          id={inputId}
          max={OUTAGES.length - 1}
          min={0}
          onChange={(event) => setIndex(event.currentTarget.valueAsNumber)}
          type="range"
          value={index}
        />
      </div>
      <div className="bg-background text-foreground rounded-2xl sm:rounded-lg px-4 py-3 sm:px-5">
        <ol>
          {attempts.map(({ number, elapsed, result }) => (
            <li
              className={cn(
                "relative grid h-9 grid-cols-[1.25rem_1fr_auto_5rem] items-center gap-2 text-sm transition-colors duration-200",
                result === "unused" && "text-muted-foreground",
              )}
              key={number}
            >
              {number < attempts.length ? (
                <span
                  aria-hidden="true"
                  className="bg-border absolute top-1/2 left-[0.3125rem] h-9 w-px"
                />
              ) : null}
              <span
                aria-hidden="true"
                className={cn(
                  "relative size-2.5 rounded-full border transition-colors duration-200",
                  result === "refused" && "border-refused bg-background",
                  result === "delivered" && "border-delivered bg-delivered",
                  result === "unused" && "border-border bg-background",
                )}
              />
              <span className="whitespace-nowrap">
                <span className="max-sm:sr-only">Attempt </span>
                {number}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {elapsed}
              </span>
              <span
                className={cn(
                  "text-right whitespace-nowrap tabular-nums",
                  result === "refused" && "text-refused",
                  result === "delivered" && "text-delivered font-medium",
                )}
              >
                {ATTEMPT_RESULT_LABELS[result]}
              </span>
            </li>
          ))}
        </ol>
        <p
          aria-live="polite"
          className="border-border mt-3 flex min-h-14 items-center border-t pt-3 text-sm font-medium text-pretty"
        >
          {describeOutage(attempts)}
        </p>
      </div>
    </div>
  );
}
