import {
  Context,
  Duration,
  Effect,
  Latch,
  Layer,
  Option,
  Ref,
  Schedule,
  Schema,
} from "effect";
import { Digest, Mac, SecureRandom } from "effect/crypto";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import {
  type DeliveryJob,
  DeliveryJobJson,
  WebhookQueue,
} from "../../index.ts";
import { InvalidQstashRequest } from "../errors/qstash.ts";
import { QstashReceiver } from "../services/receiver.ts";
import type { QstashDelivery, QstashOptions } from "../types/options.ts";
import { queueError } from "../utils/queue-error.ts";
import { makeVerifier } from "../utils/verifier.ts";

const encodeJob = Schema.encodeEffect(DeliveryJobJson);
const decodeJob = Schema.decodeEffect(DeliveryJobJson);

export const qstash = (
  options: QstashOptions,
): Layer.Layer<WebhookQueue | QstashReceiver> =>
  Layer.effectContext(
    Effect.gen(function* () {
      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.filterStatusOk,
        HttpClient.retryTransient({
          times: 3,
          schedule: Schedule.exponential("200 millis"),
        }),
      );
      const verify = yield* makeVerifier(options);
      const ready = yield* Latch.make(false);
      const registered = yield* Ref.make(
        Option.none<(job: DeliveryJob) => Effect.Effect<void, unknown>>(),
      );
      const baseUrl = (options.baseUrl ?? "https://qstash.upstash.io").replace(
        /\/$/,
        "",
      );
      const maxDelay = Duration.toSeconds(
        Duration.fromInputUnsafe(options.maxDelay ?? "7 days"),
      );

      const receive = Effect.fn("QstashReceiver.receive")(function* (
        delivery: QstashDelivery,
      ) {
        yield* verify(delivery);
        const job = yield* decodeJob(delivery.body).pipe(
          Effect.mapError(
            () => new InvalidQstashRequest({ reason: "invalid_body" }),
          ),
        );
        yield* ready.await.pipe(
          Effect.timeoutOrElse({
            duration: "10 seconds",
            orElse: () =>
              Effect.fail(
                queueError("receive")(new Error("No worker is running")),
              ),
          }),
        );
        const handler = yield* Ref.get(registered);
        if (Option.isSome(handler)) {
          yield* handler
            .value(job)
            .pipe(Effect.mapError(queueError("receive")));
        }
      });

      return Context.make(
        WebhookQueue,
        WebhookQueue.of({
          send: (job, delay) =>
            encodeJob(job).pipe(
              Effect.orDie,
              Effect.flatMap((body) =>
                HttpClientRequest.post(
                  `${baseUrl}/v2/publish/${options.destination}`,
                ).pipe(
                  HttpClientRequest.bearerToken(options.token),
                  HttpClientRequest.setHeaders({
                    "upstash-delay": `${Math.min(
                      maxDelay,
                      Math.max(0, Math.ceil(Duration.toSeconds(delay))),
                    )}s`,
                    "upstash-retries": "3",
                  }),
                  HttpClientRequest.bodyText(body, "application/json"),
                  client.execute,
                  Effect.flatMap((response) => response.text),
                  Effect.scoped,
                  Effect.mapError(queueError("send")),
                ),
              ),
              Effect.timeoutOrElse({
                duration: "15 seconds",
                orElse: () =>
                  Effect.fail(queueError("send")(new Error("Timed out"))),
              }),
              Effect.asVoid,
            ),
          run: (handler) =>
            Effect.contextWith(
              (
                context: Context.Context<
                  Effect.Services<ReturnType<typeof handler>>
                >,
              ) =>
                Ref.set(
                  registered,
                  Option.some((job: DeliveryJob) =>
                    handler(job).pipe(Effect.provideContext(context)),
                  ),
                ).pipe(
                  Effect.andThen(ready.open),
                  Effect.andThen(Effect.never),
                  Effect.ensuring(
                    ready.close.pipe(
                      Effect.andThen(Ref.set(registered, Option.none())),
                    ),
                  ),
                ),
            ),
        }),
      ).pipe(
        Context.add(
          QstashReceiver,
          QstashReceiver.of({
            receive,
            handle: (request) =>
              Effect.promise(() => request.text()).pipe(
                Effect.flatMap((body) =>
                  receive({
                    signature: request.headers.get("upstash-signature"),
                    body,
                  }),
                ),
                Effect.as(new Response(null, { status: 204 })),
                Effect.catchTags({
                  InvalidQstashRequest: ({ reason }) =>
                    Effect.succeed(
                      Response.json({ error: reason }, { status: 401 }),
                    ),
                  QueueError: (error) =>
                    Effect.logError("A delivery job failed", error).pipe(
                      Effect.as(new Response(null, { status: 500 })),
                    ),
                }),
              ),
          }),
        ),
      );
    }),
  ).pipe(
    Layer.provide([
      FetchHttpClient.layer,
      Digest.layerWebCrypto,
      Mac.layerWebCrypto.pipe(Layer.provide(SecureRandom.layerWebCrypto)),
    ]),
  );
