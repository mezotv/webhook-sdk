import type { DateTime, Option } from "effect";
import type {
  Delivery,
  DeliveryAttempt,
  DeliveryStatus,
} from "../schemas/delivery.ts";
import type { Endpoint, EndpointSecrets } from "../schemas/endpoint.ts";
import type { DeliveryId, MessageId, TenantId } from "../schemas/ids.ts";
import type { Message } from "../schemas/message.ts";

export type EndpointPatch = Partial<
  Pick<Endpoint, "url" | "description" | "events" | "disabledReason">
> & { readonly updatedAt: DateTime.Utc };

export interface InsertMessage {
  readonly message: Message;
  readonly deliveries: ReadonlyArray<Delivery>;
  readonly recoverAt: DateTime.Utc;
}

export interface InsertedMessage {
  readonly message: Message;
  readonly deliveries: ReadonlyArray<Delivery>;
  readonly duplicate: boolean;
}

export interface ListMessages {
  readonly tenantId: TenantId;
  readonly limit: number;
  readonly before?: MessageId | undefined;
}

export interface ClaimDelivery {
  readonly deliveryId: DeliveryId;
  readonly attempt: number;
  readonly now: DateTime.Utc;
  readonly recoverAt: DateTime.Utc;
}

export interface ClaimedDelivery {
  readonly delivery: Delivery;
  readonly message: Message;
  readonly target: Option.Option<{
    readonly endpoint: Endpoint;
    readonly secrets: EndpointSecrets;
  }>;
}

export interface FinishDelivery {
  readonly deliveryId: DeliveryId;
  readonly claimedAttempt: number;
  readonly record: DeliveryAttempt | null;
  readonly status: DeliveryStatus;
  readonly attempt: number;
  readonly failures: number;
  readonly nextAttemptAt: DateTime.Utc | null;
  readonly recoverAt: DateTime.Utc | null;
  readonly now: DateTime.Utc;
}

export interface ReplayDelivery {
  readonly tenantId: TenantId;
  readonly deliveryId: DeliveryId;
  readonly now: DateTime.Utc;
  readonly recoverAt: DateTime.Utc;
}

export interface RecoverDeliveries {
  readonly now: DateTime.Utc;
  readonly recoverAt: DateTime.Utc;
  readonly limit: number;
}
