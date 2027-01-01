import { Schema } from "effect";
import { DeliveryId, EndpointId, MessageId } from "../schemas/ids.ts";

export class EndpointNotFound extends Schema.TaggedError<EndpointNotFound>()(
  "EndpointNotFound",
  { endpointId: EndpointId },
  { httpApiStatus: 404 },
) {}

export class MessageNotFound extends Schema.TaggedError<MessageNotFound>()(
  "MessageNotFound",
  { messageId: MessageId },
  { httpApiStatus: 404 },
) {}

export class DeliveryNotFound extends Schema.TaggedError<DeliveryNotFound>()(
  "DeliveryNotFound",
  { deliveryId: DeliveryId },
  { httpApiStatus: 404 },
) {}

export class DeliveryInProgress extends Schema.TaggedError<DeliveryInProgress>()(
  "DeliveryInProgress",
  { deliveryId: DeliveryId },
  { httpApiStatus: 409 },
) {}

export class InvalidEndpointUrl extends Schema.TaggedError<InvalidEndpointUrl>()(
  "InvalidEndpointUrl",
  {
    url: Schema.String,
    reason: Schema.Literals([
      "malformed",
      "insecure",
      "credentials",
      "private_network",
    ]),
  },
  { httpApiStatus: 422 },
) {}

export class InvalidPayload extends Schema.TaggedError<InvalidPayload>()(
  "InvalidPayload",
  { type: Schema.String, message: Schema.String },
  { httpApiStatus: 422 },
) {}
