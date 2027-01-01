import { QueueError } from "../../index.ts";

export const queueError = (operation: string) => (cause: unknown) =>
  new QueueError({ driver: "qstash", operation, cause });
