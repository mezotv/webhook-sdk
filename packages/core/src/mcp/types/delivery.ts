import type { Schema } from "effect";
import type { AnyWebhookEvent, WebhookEvent } from "../../index.ts";

interface McpDeliveryBase {
  readonly id: string;
  readonly subscriptionId: string | null;
}

export type McpEventDelivery<Event extends AnyWebhookEvent> =
  Event extends WebhookEvent<infer Type, infer Data>
    ? McpDeliveryBase & {
        readonly _tag: "Event";
        readonly type: Type;
        readonly eventId: string;
        readonly timestamp: Date;
        readonly cursor: string | null;
        readonly data: Data["Type"];
      }
    : never;

export interface McpVerification extends McpDeliveryBase {
  readonly _tag: "Verification";
  readonly reply: { readonly challenge: string };
}

export interface McpGap extends McpDeliveryBase {
  readonly _tag: "Gap";
  readonly cursor: string | null;
}

export interface McpTermination extends McpDeliveryBase {
  readonly _tag: "Terminated";
  readonly error: {
    readonly code: number;
    readonly message: string;
    readonly data?: Schema.Json;
  };
}

export type McpDelivery<Event extends AnyWebhookEvent> =
  | McpEventDelivery<Event>
  | McpVerification
  | McpGap
  | McpTermination;
