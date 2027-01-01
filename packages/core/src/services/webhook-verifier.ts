import { Clock, Context, Duration, Effect, Layer, Schema } from "effect";
import {
  ID_HEADER,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
} from "../constants/signature.ts";
import {
  type InvalidSecret,
  SignatureError,
  UnknownEventType,
} from "../errors/signature.ts";
import { InvalidPayload } from "../errors/webhooks.ts";
import { WebhookPayload } from "../schemas/message.ts";
import type { AnyWebhookEvent, ReceivedEvent } from "../types/event.ts";
import type { VerifiedWebhook, VerifyInput } from "../types/verifier.ts";
import { readWebhookHeader } from "../utils/headers.ts";
import { Signer } from "./signer.ts";

export class WebhookVerifier extends Context.Service<
  WebhookVerifier,
  {
    readonly verify: (
      input: VerifyInput,
    ) => Effect.Effect<VerifiedWebhook, SignatureError | InvalidSecret>;
    readonly receive: <Event extends AnyWebhookEvent>(
      events: ReadonlyArray<Event>,
      input: VerifyInput,
    ) => Effect.Effect<
      ReceivedEvent<Event>,
      SignatureError | InvalidSecret | InvalidPayload | UnknownEventType
    >;
  }
>()("@webhook-sdk/core/WebhookVerifier") {
  static readonly layer: Layer.Layer<WebhookVerifier> = Layer.effect(
    WebhookVerifier,
    Effect.gen(function* () {
      const signer = yield* Signer;

      const verify = Effect.fn("WebhookVerifier.verify")(function* (
        input: VerifyInput,
      ) {
        const id = readWebhookHeader(input.headers, ID_HEADER);
        const rawTimestamp = readWebhookHeader(input.headers, TIMESTAMP_HEADER);
        const signature = readWebhookHeader(input.headers, SIGNATURE_HEADER);
        if (!id || !rawTimestamp || !signature) {
          return yield* new SignatureError({ reason: "missing_headers" });
        }
        if (!/^\d{1,12}$/.test(rawTimestamp)) {
          return yield* new SignatureError({ reason: "invalid_timestamp" });
        }
        const timestamp = Number(rawTimestamp);
        const now = yield* Clock.currentTimeMillis;
        const tolerance = Duration.toMillis(
          Duration.fromInputUnsafe(input.tolerance ?? "5 minutes"),
        );
        if (Math.abs(now - timestamp * 1000) > tolerance) {
          return yield* new SignatureError({
            reason: "timestamp_out_of_tolerance",
          });
        }
        const secrets =
          "length" in input.secret ? input.secret : [input.secret];
        const valid = yield* signer.verify({
          secrets,
          id,
          timestamp,
          body: input.body,
          signature,
        });
        if (!valid) {
          return yield* new SignatureError({ reason: "no_matching_signature" });
        }
        return { id, timestamp: new Date(timestamp * 1000), body: input.body };
      });

      const receive = Effect.fn("WebhookVerifier.receive")(function* <
        Event extends AnyWebhookEvent,
      >(events: ReadonlyArray<Event>, input: VerifyInput) {
        const verified = yield* verify(input);
        const payload = yield* Schema.decodeEffect(
          Schema.fromJsonString(WebhookPayload),
        )(verified.body).pipe(
          Effect.mapError(
            (error) =>
              new InvalidPayload({ type: "unknown", message: error.message }),
          ),
        );
        const event = events.find(({ type }) => type === payload.type);
        if (event === undefined) {
          return yield* new UnknownEventType({ type: payload.type });
        }
        const data = yield* Schema.decodeUnknownEffect(
          Schema.toCodecJson(event.data),
        )(payload.data).pipe(
          Effect.mapError(
            (error) =>
              new InvalidPayload({ type: event.type, message: error.message }),
          ),
        );
        return {
          id: verified.id,
          type: event.type,
          timestamp: new Date(payload.timestamp.epochMilliseconds),
          data,
        } as ReceivedEvent<Event>;
      });

      return WebhookVerifier.of({ verify, receive });
    }),
  ).pipe(Layer.provide(Signer.layer));
}
