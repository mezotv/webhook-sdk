import { WebhookApi } from "@webhook-sdk/core/api";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

export const SystemHandlers = HttpApiBuilder.group(
  WebhookApi,
  "system",
  (handlers) => handlers.handleAll({ health: () => Effect.void }),
);
