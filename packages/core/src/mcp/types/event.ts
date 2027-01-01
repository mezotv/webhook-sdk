import type { Schema } from "effect";
import type { AnyWebhookEvent, WebhookEvent } from "../../index.ts";

export type McpPublishableEvent = WebhookEvent<
  string,
  Schema.ConstraintCodec<unknown, Schema.Json>
>;

export interface McpEventOptions<
  Arguments extends Schema.ConstraintDecoder<unknown>,
> {
  readonly description: string;
  readonly arguments: Arguments;
}

export interface McpEmitOptions {
  readonly eventId?: string;
  readonly timestamp?: Date;
}

export interface McpEventHandle<Data, Result> {
  readonly emit: (data: Data, options?: McpEmitOptions) => Promise<Result>;
}

export interface McpEmitInput<
  Event extends AnyWebhookEvent,
> extends McpEmitOptions {
  readonly data: Event["data"]["Type"];
}
