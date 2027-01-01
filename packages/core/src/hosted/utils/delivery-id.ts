import { Option } from "effect";
import { DeliveryId, EndpointId, MessageId } from "../../index.ts";

export const joinDeliveryId = (
  messageId: MessageId,
  endpointId: EndpointId,
): DeliveryId => DeliveryId.make(`dlv_${messageId}.${endpointId}`);

export const splitDeliveryId = (deliveryId: DeliveryId) => {
  const [messageId, endpointId, rest] = deliveryId.slice(4).split(".");
  return messageId?.startsWith("msg_") &&
    endpointId?.startsWith("ep_") &&
    rest === undefined
    ? Option.some({
        messageId: MessageId.make(messageId),
        endpointId: EndpointId.make(endpointId),
      })
    : Option.none();
};
