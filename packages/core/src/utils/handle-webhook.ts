import { Config, Effect } from "effect";
import { RECEIPT_RETRY_AFTER_SECONDS } from "../constants/receipts.ts";
import { WebhookHandlerError } from "../errors/receipts.ts";
import { WebhookVerifier } from "../services/webhook-verifier.ts";
import type { AnyWebhookEvent } from "../types/event.ts";
import type { HandleWebhookOptions } from "../types/receipts.ts";
import { processOnce } from "./process-once.ts";

const respond = (status: number, headers: HeadersInit = {}) =>
  Effect.sync(() => new Response(null, { status, headers }));

export const handleWebhook =
  <Event extends AnyWebhookEvent, E, R>({
    events,
    secret,
    tolerance,
    onEvent,
    ...options
  }: HandleWebhookOptions<Event, E, R>) =>
  (request: Request) =>
    Effect.gen(function* () {
      const verifier = yield* WebhookVerifier;
      const event = yield* verifier.receive(events, {
        secret: Config.isConfig(secret) ? yield* secret : secret,
        headers: request.headers,
        body: yield* Effect.promise(() => request.text()),
        tolerance,
      });
      yield* processOnce(
        { ...options, id: event.id },
        onEvent(event).pipe(
          Effect.mapError(
            (cause) => new WebhookHandlerError({ type: event.type, cause }),
          ),
        ),
      );
      return yield* respond(204);
    }).pipe(
      Effect.catchTags({
        SignatureError: () => respond(401),
        InvalidPayload: () => respond(400),
        UnknownEventType: () => respond(204),
        AlreadyProcessing: () =>
          respond(409, { "retry-after": String(RECEIPT_RETRY_AFTER_SECONDS) }),
      }),
      Effect.catchCause((cause) =>
        Effect.logError("A webhook could not be handled", cause).pipe(
          Effect.andThen(respond(500)),
        ),
      ),
      Effect.withSpan("Webhooks.handle"),
      Effect.provide(WebhookVerifier.layer),
    );
