import { QstashReceiver } from "@webhook-sdk/core/qstash";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { QueueConfig } from "../config/server.ts";
import { QstashLive } from "../layers/queue.ts";

const Route = HttpRouter.use(
  Effect.fn(function* (router) {
    const receiver = yield* QstashReceiver;
    yield* router.add(
      "POST",
      "/v1/queue/qstash",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest;
        yield* receiver.receive({
          signature: request.headers["upstash-signature"],
          body: yield* request.text,
        });
        return HttpServerResponse.empty({ status: 204 });
      }).pipe(
        Effect.catchTag("InvalidQstashRequest", ({ reason }) =>
          Effect.succeed(
            HttpServerResponse.jsonUnsafe({ error: reason }, { status: 401 }),
          ),
        ),
      ),
    );
  }),
).pipe(Layer.provide(QstashLive));

export const QstashRoute = Layer.unwrap(
  Effect.gen(function* () {
    return (yield* QueueConfig) === "qstash" ? Route : Layer.empty;
  }),
);
