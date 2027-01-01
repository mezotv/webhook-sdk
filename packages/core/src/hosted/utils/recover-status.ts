import { Effect } from "effect";
import type { StoreError } from "../../index.ts";
import { type HostedError, toStoreError } from "../errors/hosted.ts";

export const onStatus =
  <B, E2, R2>(status: number, recover: () => Effect.Effect<B, E2, R2>) =>
  <A, R>(
    self: Effect.Effect<A, HostedError, R>,
  ): Effect.Effect<A | B, E2 | StoreError, R | R2> =>
    Effect.matchEffect(self, {
      onSuccess: (value): Effect.Effect<A | B, E2 | StoreError, R2> =>
        Effect.succeed(value),
      onFailure: (error): Effect.Effect<A | B, E2 | StoreError, R2> =>
        error.status === status ? recover() : Effect.fail(toStoreError(error)),
    });
