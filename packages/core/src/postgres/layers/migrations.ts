import { Effect, Layer } from "effect";
import { Migrator, type SqlClient, type SqlError } from "effect/sql";
import { initial } from "../migrations/0001-initial.ts";

const run = Migrator.make({});

export const postgresMigrations: Layer.Layer<
  never,
  Migrator.MigrationError | SqlError.SqlError,
  SqlClient.SqlClient
> = Layer.effectDiscard(
  run({
    table: "webhook_migrations",
    loader: Migrator.fromRecord({ "0001_initial": initial }),
  }).pipe(Effect.withSpan("WebhookStore.migrate")),
);
