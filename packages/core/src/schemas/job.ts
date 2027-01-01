import { Schema } from "effect";
import { DeliveryId } from "./ids.ts";

export const DeliveryJob = Schema.Struct({
  deliveryId: DeliveryId,
  attempt: Schema.Int,
  notBefore: Schema.Int,
});
export interface DeliveryJob extends Schema.Schema.Type<typeof DeliveryJob> {}

export const DeliveryJobJson = Schema.fromJsonString(DeliveryJob);
