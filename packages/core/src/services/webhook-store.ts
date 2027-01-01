import { Context, type Effect, type Option } from "effect";
import type { StoreError } from "../errors/store.ts";
import type { Delivery, DeliveryAttempt } from "../schemas/delivery.ts";
import type { Endpoint, EndpointSecrets } from "../schemas/endpoint.ts";
import type { Message } from "../schemas/message.ts";
import type {
  ClaimDelivery,
  ClaimedDelivery,
  EndpointPatch,
  FinishDelivery,
  InsertMessage,
  InsertedMessage,
  ListMessages,
  RecoverDeliveries,
  ReplayDelivery,
} from "../types/store.ts";
import type {
  DeliveryRef,
  EndpointRef,
  MessageRef,
} from "../types/webhooks.ts";
import type { TenantId } from "../schemas/ids.ts";

export class WebhookStore extends Context.Service<
  WebhookStore,
  {
    readonly createEndpoint: (
      endpoint: Endpoint,
      secrets: EndpointSecrets,
    ) => Effect.Effect<void, StoreError>;
    readonly getEndpoint: (
      ref: EndpointRef,
    ) => Effect.Effect<Option.Option<Endpoint>, StoreError>;
    readonly listEndpoints: (
      tenantId: TenantId,
    ) => Effect.Effect<ReadonlyArray<Endpoint>, StoreError>;
    readonly updateEndpoint: (
      ref: EndpointRef,
      patch: EndpointPatch,
    ) => Effect.Effect<Option.Option<Endpoint>, StoreError>;
    readonly deleteEndpoint: (
      ref: EndpointRef,
    ) => Effect.Effect<boolean, StoreError>;
    readonly getSecrets: (
      ref: EndpointRef,
    ) => Effect.Effect<Option.Option<EndpointSecrets>, StoreError>;
    readonly setSecrets: (
      ref: EndpointRef,
      secrets: EndpointSecrets,
    ) => Effect.Effect<boolean, StoreError>;
    readonly insertMessage: (
      input: InsertMessage,
    ) => Effect.Effect<InsertedMessage, StoreError>;
    readonly getMessage: (
      ref: MessageRef,
    ) => Effect.Effect<Option.Option<Message>, StoreError>;
    readonly listMessages: (
      input: ListMessages,
    ) => Effect.Effect<ReadonlyArray<Message>, StoreError>;
    readonly getDelivery: (
      ref: DeliveryRef,
    ) => Effect.Effect<Option.Option<Delivery>, StoreError>;
    readonly listDeliveries: (
      ref: MessageRef,
    ) => Effect.Effect<ReadonlyArray<Delivery>, StoreError>;
    readonly listAttempts: (
      ref: DeliveryRef,
    ) => Effect.Effect<ReadonlyArray<DeliveryAttempt>, StoreError>;
    readonly claimDelivery: (
      input: ClaimDelivery,
    ) => Effect.Effect<Option.Option<ClaimedDelivery>, StoreError>;
    readonly finishDelivery: (
      input: FinishDelivery,
    ) => Effect.Effect<boolean, StoreError>;
    readonly replayDelivery: (
      input: ReplayDelivery,
    ) => Effect.Effect<Option.Option<Delivery>, StoreError>;
    readonly recoverDeliveries: (
      input: RecoverDeliveries,
    ) => Effect.Effect<ReadonlyArray<Delivery>, StoreError>;
  }
>()("@webhook-sdk/core/WebhookStore") {}
