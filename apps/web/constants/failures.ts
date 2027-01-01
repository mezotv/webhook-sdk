import type { Failure } from "@/types/failures";

export const FAILURES: readonly Failure[] = [
  {
    when: "The endpoint answers 500 or times out",
    result:
      "It is tried again up to 9 times over about 3 days. You can change the schedule.",
  },
  {
    when: "The endpoint asks for time with Retry-After",
    result: "The next attempt waits at least that long, up to 24 hours.",
  },
  {
    when: "The endpoint answers 410 Gone",
    result: "The endpoint is switched off and its deliveries stop.",
  },
  {
    when: "Your queue is down",
    result:
      "The send still succeeds because the delivery is in your database. It is queued when the broker is back.",
  },
  {
    when: "A worker dies mid-delivery",
    result: "Another worker picks the delivery up once its lease runs out.",
  },
  {
    when: "You send the same event twice",
    result:
      "The second send with the same idempotency key returns the first message.",
  },
  {
    when: "Someone registers an internal URL",
    result:
      "Private and loopback addresses are refused, including hostnames that resolve to one.",
  },
  {
    when: "A signing secret leaks",
    result:
      "Rotate it. Requests carry both signatures for 24 hours while the receiver switches.",
  },
];
