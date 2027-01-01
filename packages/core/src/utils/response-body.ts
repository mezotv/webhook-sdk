import { Effect, Stream } from "effect";
import type { HttpClientError, HttpClientResponse } from "effect/http";

const empty: {
  readonly chunks: ReadonlyArray<Uint8Array>;
  readonly size: number;
} = {
  chunks: [],
  size: 0,
};

export const readBodyPrefix = (
  response: HttpClientResponse.HttpClientResponse,
  limit: number,
): Effect.Effect<string, HttpClientError.HttpClientError> =>
  response.stream.pipe(
    Stream.scan(
      () => empty,
      (state, chunk: Uint8Array) => ({
        chunks: [...state.chunks, chunk],
        size: state.size + chunk.length,
      }),
    ),
    Stream.takeUntil((state) => state.size >= limit),
    Stream.runLast,
    Effect.map((last) => {
      const chunks = last._tag === "Some" ? last.value.chunks : [];
      const decoder = new TextDecoder();
      const text = chunks
        .map((chunk) => decoder.decode(chunk, { stream: true }))
        .join("");
      return text.slice(0, limit).replaceAll("\u0000", "");
    }),
  );
