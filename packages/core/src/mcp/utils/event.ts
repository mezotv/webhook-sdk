import { Effect, Schema } from "effect";
import { encodeEventData } from "../../utils/encode-event.ts";
import { McpEmitError } from "../errors/mcp.ts";
import type {
  McpEmitInput,
  McpEventHandle,
  McpEventOptions,
  McpPublishableEvent,
} from "../types/event.ts";
import { toMcpSchema } from "./schema.ts";

export const mcpEvent = <
  Event extends McpPublishableEvent,
  Arguments extends Schema.ConstraintDecoder<unknown>,
>(
  event: Event,
  options: McpEventOptions<Arguments>,
) => ({
  name: event.type,
  description: options.description,
  inputSchema: toMcpSchema(options.arguments),
  payloadSchema: toMcpSchema(Schema.toEncoded<Event["data"]>(event.data)),
});

export const emitMcpEvent = Effect.fn("Mcp.emit")(function* <
  Event extends McpPublishableEvent,
  Result,
>(
  event: Event,
  handle: McpEventHandle<Event["data"]["Encoded"], Result>,
  { data, ...options }: McpEmitInput<Event>,
) {
  const encoded = yield* encodeEventData(event, data);
  return yield* Effect.tryPromise({
    try: () => handle.emit(encoded, options),
    catch: (cause) => new McpEmitError({ event: event.type, cause }),
  });
});
