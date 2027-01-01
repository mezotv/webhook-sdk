import type { Redacted } from "effect";
import type { Delivery } from "../schemas/delivery.ts";
import type {
  CreateEndpoint,
  Endpoint,
  UpdateEndpoint,
} from "../schemas/endpoint.ts";
import type {
  DeliveryId,
  EndpointId,
  MessageId,
  TenantId,
} from "../schemas/ids.ts";
import type { Message } from "../schemas/message.ts";

export interface EndpointRef {
  readonly tenantId: TenantId;
  readonly endpointId: EndpointId;
}

export interface CreateEndpointInput extends CreateEndpoint {
  readonly tenantId: TenantId;
}

export interface UpdateEndpointInput extends UpdateEndpoint, EndpointRef {}

export interface CreatedEndpoint {
  readonly endpoint: Endpoint;
  readonly secret: Redacted.Redacted<string>;
}

export interface SendInput<Data> {
  readonly tenantId: TenantId;
  readonly data: Data;
  readonly idempotencyKey?: string | undefined;
}

export interface SendRawInput extends SendInput<unknown> {
  readonly type: string;
}

export interface SentMessage {
  readonly message: Message;
  readonly deliveries: ReadonlyArray<Delivery>;
  readonly duplicate: boolean;
}

export interface MessageRef {
  readonly tenantId: TenantId;
  readonly messageId: MessageId;
}

export interface DeliveryRef {
  readonly tenantId: TenantId;
  readonly deliveryId: DeliveryId;
}
