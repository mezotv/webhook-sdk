import { HttpApi, OpenApi } from "effect/http-api";
import { DeliveriesGroup } from "./groups/deliveries.ts";
import { EndpointsGroup } from "./groups/endpoints.ts";
import { MessagesGroup } from "./groups/messages.ts";
import { SystemGroup } from "./groups/system.ts";

export class WebhookApi extends HttpApi.make("webhook-sdk")
  .add(SystemGroup)
  .add(EndpointsGroup)
  .add(MessagesGroup)
  .add(DeliveriesGroup)
  .annotateMerge(OpenApi.annotations({ title: "Webhook SDK" })) {}
