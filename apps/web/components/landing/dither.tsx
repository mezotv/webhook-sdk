"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";

import type { DitherProps } from "@/types/dither";

export function Dither({
  shape,
  back,
  front,
  scale = 1,
  className,
}: DitherProps) {
  const frameRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) {
      return;
    }
    const mounted = new AbortController();
    const { signal } = mounted;
    const load = async () => {
      const { mountDither } = await import("@/lib/mount-dither");
      if (!signal.aborted) {
        mountDither(frame, { shape, back, front, scale }, signal);
      }
    };
    load().catch((error: unknown) => {
      frame.replaceChildren();
      console.warn("The dither could not start", error);
    });
    return () => mounted.abort();
  }, [shape, back, front, scale]);

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none overflow-hidden", className)}
    >
      <div className="size-full" ref={frameRef} />
    </div>
  );
}
