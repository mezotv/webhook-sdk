import { HttpApiMiddleware, HttpApiSecurity } from "effect/http-api";
import { Unauthorized } from "../errors/unauthorized.ts";

export class Authorization extends HttpApiMiddleware.Service<Authorization>()(
  "@webhook-sdk/core/Authorization",
  {
    requiredForClient: true,
    security: { bearer: HttpApiSecurity.bearer },
    error: Unauthorized,
  },
) {}
