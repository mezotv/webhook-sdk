import { Schema } from "effect";
import { EndpointId, TenantId } from "./ids.ts";

export const EventPattern = Schema.String.check(
  Schema.isPattern(/^(\*|[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*(\.\*)?)$/),
);

export const Endpoint = Schema.Struct({
  id: EndpointId,
  tenantId: TenantId,
  url: Schema.String,
  description: Schema.NullOr(Schema.String),
  events: Schema.NonEmptyArray(EventPattern),
  disabledReason: Schema.NullOr(Schema.Literals(["manual", "gone"])),
  createdAt: Schema.DateTimeUtcFromString,
  updatedAt: Schema.DateTimeUtcFromString,
});
export interface Endpoint extends Schema.Schema.Type<typeof Endpoint> {}

export const EndpointSecrets = Schema.Struct({
  current: Schema.RedactedFromValue(Schema.String),
  previous: Schema.NullOr(Schema.RedactedFromValue(Schema.String)),
  previousExpiresAt: Schema.NullOr(Schema.DateTimeUtcFromString),
});
export interface EndpointSecrets extends Schema.Schema.Type<
  typeof EndpointSecrets
> {}

export const CreateEndpoint = Schema.Struct({
  url: Schema.String,
  description: Schema.optionalKey(Schema.NullOr(Schema.String)),
  events: Schema.optionalKey(Endpoint.fields.events),
});
export interface CreateEndpoint extends Schema.Schema.Type<
  typeof CreateEndpoint
> {}

export const UpdateEndpoint = Schema.Struct({
  url: Schema.optionalKey(Schema.String),
  description: Schema.optionalKey(Schema.NullOr(Schema.String)),
  events: Schema.optionalKey(Endpoint.fields.events),
  disabled: Schema.optionalKey(Schema.Boolean),
});
export interface UpdateEndpoint extends Schema.Schema.Type<
  typeof UpdateEndpoint
> {}
