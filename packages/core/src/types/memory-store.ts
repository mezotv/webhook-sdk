import type { DateTime } from "effect";
import type { Delivery, DeliveryAttempt } from "../schemas/delivery.ts";
import type { Endpoint, EndpointSecrets } from "../schemas/endpoint.ts";
import type { Message } from "../schemas/message.ts";

export interface MemoryEndpoint {
  readonly endpoint: Endpoint;
  readonly secrets: EndpointSecrets;
}

export interface MemoryDelivery {
  readonly delivery: Delivery;
  readonly recoverAt: DateTime.Utc | null;
}

export interface MemoryState {
  readonly endpoints: Map<string, MemoryEndpoint>;
  readonly messages: Map<string, Message>;
  readonly deliveries: Map<string, MemoryDelivery>;
  readonly attempts: Map<string, ReadonlyArray<DeliveryAttempt>>;
}
