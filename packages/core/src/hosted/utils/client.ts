import { Duration, Effect, Schedule, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { HostedError } from "../errors/hosted.ts";
import type { HostedClientOptions, HostedRequest } from "../types/client.ts";

const TIMEOUT = Duration.seconds(15);
const ERROR_MESSAGE_LENGTH = 500;

const isTransient = ({ status }: HostedError) =>
  status === null || status === 408 || status === 429 || status >= 500;

export const makeHostedClient = Effect.fnUntraced(function* (
  options: HostedClientOptions,
) {
  const client = yield* HttpClient.HttpClient;
  const baseUrl = options.baseUrl.replace(/\/+$/, "");

  const text = (input: HostedRequest) => {
    const fail = (
      status: number | null,
      message: string,
      cause?: unknown,
    ): HostedError =>
      new HostedError({
        provider: options.provider,
        operation: input.operation,
        status,
        message,
        ...(cause === undefined ? {} : { cause }),
      });
    const request = HttpClientRequest.make(input.method)(
      `${baseUrl}/${input.path.map(encodeURIComponent).join("/")}`,
    ).pipe(
      HttpClientRequest.bearerToken(options.token),
      HttpClientRequest.acceptJson,
      HttpClientRequest.setUrlParams(input.query ?? {}),
      (self) =>
        input.body === undefined
          ? self
          : HttpClientRequest.bodyText(
              self,
              JSON.stringify(input.body),
              "application/json",
            ),
    );
    return client.execute(request).pipe(
      Effect.flatMap((response) =>
        Effect.map(response.text, (body) => ({
          status: response.status,
          body,
        })),
      ),
      Effect.scoped,
      Effect.mapError((error) => fail(null, error.message, error)),
      Effect.flatMap(({ status, body }) =>
        status >= 200 && status < 300
          ? Effect.succeed(body)
          : Effect.fail(
              fail(
                status,
                `${options.provider} answered ${status}: ${body.slice(0, ERROR_MESSAGE_LENGTH)}`,
              ),
            ),
      ),
      Effect.retry({
        times: input.repeatable === true || input.method === "GET" ? 3 : 0,
        schedule: Schedule.exponential("200 millis"),
        while: isTransient,
      }),
      Effect.timeoutOrElse({
        duration: TIMEOUT,
        orElse: () => Effect.fail(fail(null, "The request timed out")),
      }),
      Effect.withSpan(`${options.provider}.${input.operation}`),
    );
  };

  return {
    run: (input: HostedRequest): Effect.Effect<void, HostedError> =>
      Effect.asVoid(text(input)),
    json: <A, I>(
      input: HostedRequest,
      schema: Schema.Codec<A, I>,
    ): Effect.Effect<A, HostedError> =>
      text(input).pipe(
        Effect.flatMap((body) =>
          Schema.decodeEffect(Schema.fromJsonString(schema))(body).pipe(
            Effect.mapError(
              (error) =>
                new HostedError({
                  provider: options.provider,
                  operation: input.operation,
                  status: null,
                  message: `${options.provider} sent an unexpected response`,
                  cause: error,
                }),
            ),
          ),
        ),
      ),
  };
});
