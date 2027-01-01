import { Context, type Effect } from "effect";
import type { QueueError } from "../../index.ts";
import type { InvalidQstashRequest } from "../errors/qstash.ts";
import type { QstashDelivery } from "../types/options.ts";

export class QstashReceiver extends Context.Service<
  QstashReceiver,
  {
    readonly receive: (
      delivery: QstashDelivery,
    ) => Effect.Effect<void, InvalidQstashRequest | QueueError>;
    readonly handle: (request: Request) => Effect.Effect<Response>;
  }
>()("@webhook-sdk/core/QstashReceiver") {}
