import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import { Webhooks } from "@webhook-sdk/core";
import { WebhookApi } from "@webhook-sdk/core/api";
import { Effect, Layer } from "effect";
import { HttpRouter } from "effect/http";
import { HttpApiBuilder, HttpApiScalar } from "effect/http-api";
import { createServer } from "node:http";
import { RoleConfig, ServerConfig } from "./config/server.ts";
import { DeliveriesHandlers } from "./handlers/deliveries.ts";
import { EndpointsHandlers } from "./handlers/endpoints.ts";
import { MessagesHandlers } from "./handlers/messages.ts";
import { QstashRoute } from "./handlers/qstash.ts";
import { SystemHandlers } from "./handlers/system.ts";
import { AuthorizationLive } from "./layers/authorization.ts";
import { DeliveryOptionsLive } from "./layers/delivery-options.ts";
import { QueueLive, WorkerLive } from "./layers/queue.ts";
import { StoreLive } from "./layers/store.ts";

const ApiRoutes = HttpApiBuilder.layer(WebhookApi, {
  openapiPath: "/openapi.json",
}).pipe(
  Layer.provide([
    SystemHandlers,
    EndpointsHandlers,
    MessagesHandlers,
    DeliveriesHandlers,
  ]),
  Layer.provide([AuthorizationLive, Webhooks.layer]),
);

const HttpLive = Layer.unwrap(
  Effect.gen(function* () {
    if ((yield* RoleConfig) === "worker") {
      return Layer.empty;
    }
    const { port } = yield* ServerConfig;
    return HttpRouter.serve(
      Layer.mergeAll(
        ApiRoutes,
        HttpApiScalar.layer(WebhookApi, { path: "/docs" }),
        QstashRoute,
      ),
    ).pipe(
      Layer.provide(
        NodeHttpServer.layer(createServer, {
          port,
          gracefulShutdownTimeout: "5 seconds",
        }),
      ),
    );
  }),
);

const Live = Layer.merge(HttpLive, WorkerLive).pipe(
  Layer.provide([QueueLive, StoreLive]),
  Layer.provide(DeliveryOptionsLive),
);

NodeRuntime.runMain(Layer.launch(Live));
