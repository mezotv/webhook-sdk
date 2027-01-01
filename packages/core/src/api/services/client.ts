import { Context, Layer, type Redacted } from "effect";
import {
  type HttpClient as Client,
  HttpClient,
  HttpClientRequest,
} from "effect/http";
import { HttpApiClient, HttpApiMiddleware } from "effect/http-api";
import { Authorization } from "../middleware/authorization.ts";
import { WebhookApi } from "../webhook-api.ts";

export class WebhookClient extends Context.Service<
  WebhookClient,
  HttpApiClient.ForApi<typeof WebhookApi>
>()("@webhook-sdk/core/WebhookClient") {
  static readonly layer = (options: {
    readonly baseUrl: string;
    readonly apiKey: Redacted.Redacted<string>;
  }): Layer.Layer<WebhookClient, never, Client.HttpClient> =>
    Layer.effect(
      WebhookClient,
      HttpApiClient.make(WebhookApi, {
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.prependUrl(options.baseUrl),
        ),
      }),
    ).pipe(
      Layer.provide(
        HttpApiMiddleware.layerClient(Authorization, ({ next, request }) =>
          next(HttpClientRequest.bearerToken(request, options.apiKey)),
        ),
      ),
    );
}
