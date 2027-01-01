import {
  Clock,
  Context,
  DateTime,
  Duration,
  Effect,
  Layer,
  Option,
  Random,
  Schedule,
} from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import {
  EARLY_JOB_TOLERANCE_MS,
  LEASE_MARGIN_MS,
} from "../constants/delivery.ts";
import {
  ID_HEADER,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
} from "../constants/signature.ts";
import type { QueueError } from "../errors/queue.ts";
import type { StoreError } from "../errors/store.ts";
import type { DeliveryStatus } from "../schemas/delivery.ts";
import type { Endpoint, EndpointSecrets } from "../schemas/endpoint.ts";
import type { DeliveryJob } from "../schemas/job.ts";
import type { Message } from "../schemas/message.ts";
import type { ResponseOutcome } from "../types/outcome.ts";
import type { FinishDelivery } from "../types/store.ts";
import { validateEndpointUrl } from "../utils/endpoint-url.ts";
import { readBodyPrefix } from "../utils/response-body.ts";
import { nextRetryDelay, parseRetryAfter } from "../utils/retry.ts";
import { DeliveryOptions } from "./delivery-options.ts";
import { WebhookQueue } from "./webhook-queue.ts";
import { Signer } from "./signer.ts";
import { WebhookStore } from "./webhook-store.ts";

export class Deliverer extends Context.Service<
  Deliverer,
  {
    readonly process: (
      job: DeliveryJob,
    ) => Effect.Effect<void, StoreError | QueueError>;
  }
>()("@webhook-sdk/core/Deliverer") {
  static readonly layer: Layer.Layer<
    Deliverer,
    never,
    WebhookStore | WebhookQueue | HttpClient.HttpClient
  > = Layer.effect(
    Deliverer,
    Effect.gen(function* () {
      const store = yield* WebhookStore;
      const queue = yield* WebhookQueue;
      const client = yield* HttpClient.HttpClient;
      const signer = yield* Signer;
      const options = yield* DeliveryOptions;
      const timeout = Duration.fromInputUnsafe(options.timeout);
      const grace = Duration.fromInputUnsafe(options.recoveryGrace);

      const request = Effect.fnUntraced(function* (
        message: Message,
        endpoint: Endpoint,
        secrets: EndpointSecrets,
        now: DateTime.Utc,
      ) {
        const url = yield* validateEndpointUrl(endpoint.url, options);
        const timestamp = Math.floor(DateTime.toEpochMillis(now) / 1000);
        const active =
          secrets.previous !== null &&
          secrets.previousExpiresAt !== null &&
          DateTime.isGreaterThan(secrets.previousExpiresAt, now)
            ? [secrets.current, secrets.previous]
            : [secrets.current];
        const signature = yield* signer.sign({
          secrets: active,
          id: message.id,
          timestamp,
          body: message.body,
        });
        const response = yield* HttpClientRequest.post(url).pipe(
          HttpClientRequest.bodyText(message.body, "application/json"),
          HttpClientRequest.setHeaders({
            "user-agent": options.userAgent,
            [ID_HEADER]: message.id,
            [TIMESTAMP_HEADER]: String(timestamp),
            [SIGNATURE_HEADER]: signature,
          }),
          client.execute,
        );
        const responseBody = yield* readBodyPrefix(
          response,
          options.responseBodyLimit,
        ).pipe(Effect.orElseSucceed(() => null));
        const success = response.status >= 200 && response.status < 300;
        return {
          statusCode: response.status,
          error: success ? null : `HTTP ${response.status}`,
          responseBody,
          retryAfterMs: [429, 503].includes(response.status)
            ? parseRetryAfter(
                response.headers["retry-after"],
                yield* Clock.currentTimeMillis,
              )
            : null,
        } satisfies ResponseOutcome;
      });

      const attempt = (
        message: Message,
        endpoint: Endpoint,
        secrets: EndpointSecrets,
        now: DateTime.Utc,
      ): Effect.Effect<ResponseOutcome> => {
        const failed = (error: string): ResponseOutcome => ({
          statusCode: null,
          error,
          responseBody: null,
          retryAfterMs: null,
        });
        return request(message, endpoint, secrets, now).pipe(
          Effect.scoped,
          Effect.timeout(timeout),
          Effect.provideService(HttpClient.TracerPropagationEnabled, false),
          Effect.provideService(FetchHttpClient.RequestInit, {
            redirect: "manual",
          }),
          Effect.catchTags({
            TimeoutError: () => Effect.succeed(failed("timeout")),
            HttpClientError: (error) =>
              Effect.succeed(failed(error.reason._tag)),
            InvalidEndpointUrl: (error) =>
              Effect.succeed(failed(`invalid_url: ${error.reason}`)),
            InvalidSecret: () => Effect.succeed(failed("invalid_secret")),
          }),
        );
      };

      const finish = (input: FinishDelivery) =>
        store.finishDelivery(input).pipe(
          Effect.retry({
            times: 3,
            schedule: Schedule.exponential("100 millis"),
          }),
        );

      const process = Effect.fn("Deliverer.process")(function* (
        job: DeliveryJob,
      ) {
        yield* Effect.annotateCurrentSpan({
          deliveryId: job.deliveryId,
          attempt: job.attempt,
        });
        const startedAt = yield* DateTime.now;
        const wait = job.notBefore - DateTime.toEpochMillis(startedAt);
        if (wait > EARLY_JOB_TOLERANCE_MS) {
          return yield* queue.send(job, Duration.millis(wait));
        }

        const claimed = yield* store.claimDelivery({
          deliveryId: job.deliveryId,
          attempt: job.attempt,
          now: startedAt,
          recoverAt: DateTime.addDuration(
            startedAt,
            Duration.millis(Duration.toMillis(timeout) + LEASE_MARGIN_MS),
          ),
        });
        if (Option.isNone(claimed)) {
          return yield* Effect.logDebug("Skipped a stale or duplicate job");
        }
        const { delivery, message, target } = claimed.value;

        if (
          Option.isNone(target) ||
          target.value.endpoint.disabledReason !== null
        ) {
          yield* finish({
            deliveryId: delivery.id,
            claimedAttempt: delivery.attempt,
            record: null,
            status: "cancelled",
            attempt: delivery.attempt,
            failures: delivery.failures,
            nextAttemptAt: null,
            recoverAt: null,
            now: startedAt,
          });
          return;
        }

        const { endpoint, secrets } = target.value;
        const outcome = yield* attempt(message, endpoint, secrets, startedAt);
        const finishedAt = yield* DateTime.now;
        const succeeded = outcome.error === null;
        const gone = outcome.statusCode === 410;
        const failures = succeeded ? delivery.failures : delivery.failures + 1;
        const delay =
          succeeded || gone
            ? null
            : nextRetryDelay(
                options,
                failures,
                yield* Random.next,
                outcome.retryAfterMs,
              );
        const nextAttemptAt =
          delay === null
            ? null
            : DateTime.addDuration(finishedAt, Duration.millis(delay));
        const status: DeliveryStatus = succeeded
          ? "succeeded"
          : nextAttemptAt === null
            ? "failed"
            : "pending";
        const nextAttempt =
          nextAttemptAt === null ? delivery.attempt : delivery.attempt + 1;

        const recorded = yield* finish({
          deliveryId: delivery.id,
          claimedAttempt: delivery.attempt,
          record: {
            deliveryId: delivery.id,
            attempt: delivery.attempt,
            outcome: succeeded ? "succeeded" : "failed",
            statusCode: outcome.statusCode,
            error: outcome.error,
            responseBody: outcome.responseBody,
            durationMs: Math.round(
              DateTime.toEpochMillis(finishedAt) -
                DateTime.toEpochMillis(startedAt),
            ),
            attemptedAt: startedAt,
          },
          status,
          attempt: nextAttempt,
          failures,
          nextAttemptAt,
          recoverAt:
            nextAttemptAt === null
              ? null
              : DateTime.addDuration(nextAttemptAt, grace),
          now: finishedAt,
        });

        if (gone) {
          yield* store.updateEndpoint(
            { tenantId: endpoint.tenantId, endpointId: endpoint.id },
            { disabledReason: "gone", updatedAt: finishedAt },
          );
        }
        if (recorded && nextAttemptAt !== null && delay !== null) {
          yield* queue
            .send(
              {
                deliveryId: delivery.id,
                attempt: nextAttempt,
                notBefore: DateTime.toEpochMillis(nextAttemptAt),
              },
              Duration.millis(delay),
            )
            .pipe(
              Effect.catchTag("QueueError", (error) =>
                Effect.logWarning(
                  "Could not enqueue a retry, recovery will pick it up",
                  error,
                ),
              ),
            );
        }
        yield* Effect.logDebug("Delivery attempt finished").pipe(
          Effect.annotateLogs({
            deliveryId: delivery.id,
            attempt: delivery.attempt,
            status,
            statusCode: outcome.statusCode,
          }),
        );
      });

      return Deliverer.of({ process });
    }),
  ).pipe(Layer.provide(Signer.layer));
}
