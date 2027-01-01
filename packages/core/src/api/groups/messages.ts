import {
  Delivery,
  InvalidPayload,
  Message,
  MessageId,
  MessageNotFound,
  TenantId,
} from "../../index.ts";
import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api";
import { Authorization } from "../middleware/authorization.ts";
import {
  ListMessagesQuery,
  SendMessage,
  SentMessage,
} from "../schemas/requests.ts";

const params = { tenantId: TenantId, messageId: MessageId };

export class MessagesGroup extends HttpApiGroup.make("messages")
  .add(
    HttpApiEndpoint.post("send", "/", {
      params: { tenantId: TenantId },
      payload: SendMessage,
      success: SentMessage.pipe(HttpApiSchema.status(202)),
      error: InvalidPayload,
    }),
    HttpApiEndpoint.get("list", "/", {
      params: { tenantId: TenantId },
      query: ListMessagesQuery,
      success: Schema.Array(Message),
    }),
    HttpApiEndpoint.get("get", "/:messageId", {
      params,
      success: Message,
      error: MessageNotFound,
    }),
    HttpApiEndpoint.get("deliveries", "/:messageId/deliveries", {
      params,
      success: Schema.Array(Delivery),
      error: MessageNotFound,
    }),
  )
  .prefix("/v1/tenants/:tenantId/messages")
  .middleware(Authorization) {}
