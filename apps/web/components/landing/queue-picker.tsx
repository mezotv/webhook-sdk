"use client";

import { useState } from "react";

import { CodeBlock } from "@/components/code-block/components/code-block";
import { SegmentedControl } from "@/components/segmented-control/components/segmented-control";
import { Text } from "@/components/typography/components/typography";
import { SEND_SAMPLE } from "@/constants/code-samples";
import { QUEUE_SAMPLES } from "@/constants/queues";
import type { QueueId } from "@/types/queues";

export function QueuePicker() {
  const [queue, setQueue] = useState<QueueId>("bullmq");
  const sample =
    QUEUE_SAMPLES.find(({ value }) => value === queue) ?? QUEUE_SAMPLES[0];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="-mx-5 [scrollbar-width:none] overflow-x-auto px-5 lg:mx-0 lg:px-0">
          <SegmentedControl
            aria-label="Queue"
            className="whitespace-nowrap"
            onValueChange={setQueue}
            options={QUEUE_SAMPLES}
            size="sm"
            value={queue}
          />
        </div>
        <CodeBlock
          code={sample?.code ?? ""}
          filename="queue.ts"
          label="queue.ts"
        />
        <Text className="max-w-prose px-1" size="sm" tone="muted">
          {sample?.delay}
        </Text>
      </div>
      <CodeBlock code={SEND_SAMPLE} filename="webhooks.ts" label="webhooks.ts" />
    </div>
  );
}
