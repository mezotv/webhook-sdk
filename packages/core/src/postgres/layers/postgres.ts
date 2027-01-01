import { Layer } from "effect";
import type { Migrator, SqlClient, SqlError } from "effect/sql";
import type { WebhookStore } from "../../index.ts";
import { postgresMigrations } from "./migrations.ts";
import { postgresStore } from "./store.ts";

export const postgres: Layer.Layer<
  WebhookStore,
  Migrator.MigrationError | SqlError.SqlError,
  SqlClient.SqlClient
> = postgresStore.pipe(Layer.provide(postgresMigrations));
