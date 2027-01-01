import {
  CreateEndpoint,
  Endpoint,
  EndpointId,
  EndpointNotFound,
  InvalidEndpointUrl,
  TenantId,
  UpdateEndpoint,
} from "../../index.ts";
import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema } from "effect/http-api";
import { Authorization } from "../middleware/authorization.ts";
import { CreatedEndpoint, EndpointSecret } from "../schemas/requests.ts";

const params = { tenantId: TenantId, endpointId: EndpointId };

export class EndpointsGroup extends HttpApiGroup.make("endpoints")
  .add(
    HttpApiEndpoint.post("create", "/", {
      params: { tenantId: TenantId },
      payload: CreateEndpoint,
      success: CreatedEndpoint.pipe(HttpApiSchema.status(201)),
      error: InvalidEndpointUrl,
    }),
    HttpApiEndpoint.get("list", "/", {
      params: { tenantId: TenantId },
      success: Schema.Array(Endpoint),
    }),
    HttpApiEndpoint.get("get", "/:endpointId", {
      params,
      success: Endpoint,
      error: EndpointNotFound,
    }),
    HttpApiEndpoint.patch("update", "/:endpointId", {
      params,
      payload: UpdateEndpoint,
      success: Endpoint,
      error: [EndpointNotFound, InvalidEndpointUrl],
    }),
    HttpApiEndpoint.delete("remove", "/:endpointId", {
      params,
      success: HttpApiSchema.NoContent,
      error: EndpointNotFound,
    }),
    HttpApiEndpoint.get("secret", "/:endpointId/secret", {
      params,
      success: EndpointSecret,
      error: EndpointNotFound,
    }),
    HttpApiEndpoint.post("rotateSecret", "/:endpointId/secret/rotate", {
      params,
      success: EndpointSecret,
      error: EndpointNotFound,
    }),
  )
  .prefix("/v1/tenants/:tenantId/endpoints")
  .middleware(Authorization) {}
