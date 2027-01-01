import { WebhookApi } from "@webhook-sdk/core/api";
import { OpenApi } from "effect/http-api";
import { writeFile } from "node:fs/promises";

await writeFile(
  new URL("../openapi.json", import.meta.url),
  `${JSON.stringify(OpenApi.fromApi(WebhookApi), null, 2)}\n`,
);
