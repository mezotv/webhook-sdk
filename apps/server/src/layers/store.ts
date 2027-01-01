import { PgClient } from "@effect/sql-pg";
import { memoryStore } from "@webhook-sdk/core";
import { postgres } from "@webhook-sdk/core/postgres";
import { Config, Effect, Layer } from "effect";

const PostgresLive = postgres.pipe(
  Layer.provide(PgClient.layerConfig({ url: Config.Redacted("DATABASE_URL") })),
);

export const StoreLive = Layer.unwrap(
  Effect.gen(function* () {
    const store = yield* Config.Literals(["postgres", "memory"], "STORE").pipe(
      Config.withDefault("postgres" as const),
    );
    return store === "postgres" ? PostgresLive : memoryStore;
  }),
);
