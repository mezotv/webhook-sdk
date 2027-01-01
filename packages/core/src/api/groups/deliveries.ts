import {
  Delivery,
  DeliveryAttempt,
  DeliveryId,
  DeliveryInProgress,
  DeliveryNotFound,
  TenantId,
} from "../../index.ts";
import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api";
import { Authorization } from "../middleware/authorization.ts";

const params = { tenantId: TenantId, deliveryId: DeliveryId };

export class DeliveriesGroup extends HttpApiGroup.make("deliveries")
  .add(
    HttpApiEndpoint.get("attempts", "/:deliveryId/attempts", {
      params,
      success: Schema.Array(DeliveryAttempt),
      error: DeliveryNotFound,
    }),
    HttpApiEndpoint.post("replay", "/:deliveryId/replay", {
      params,
      success: Delivery.pipe(HttpApiSchema.status(202)),
      error: [DeliveryNotFound, DeliveryInProgress],
    }),
  )
  .prefix("/v1/tenants/:tenantId/deliveries")
  .middleware(Authorization) {}
