import type { Schema } from "effect";
import type { WebhookEvent } from "../types/event.ts";

export const defineEvent = <
  const Type extends string,
  Data extends Schema.ConstraintCodec<unknown, unknown>,
>(
  type: Type,
  data: Data,
): WebhookEvent<Type, Data> => ({ type, data });
