import { Array as Arr } from "effect";
import type { Endpoint } from "../../index.ts";
import { SVIX_MAX_CHANNELS } from "../constants/svix.ts";
import type { SvixEndpoint } from "../schemas/api.ts";

const TYPE = "type.";
const PREFIX = "prefix.";

export const messageChannels = (type: string): ReadonlyArray<string> => {
  const segments = type.split(".");
  const prefixes = segments
    .slice(0, -1)
    .map((_, index) => `${PREFIX}${segments.slice(0, index + 1).join(".")}`);
  return [`${TYPE}${type}`, ...prefixes].slice(0, SVIX_MAX_CHANNELS);
};

export const exactEvents = (
  events: Endpoint["events"],
): ReadonlyArray<string> =>
  events.some((event) => event.endsWith("*")) ? [] : events;

export const endpointFilters = (events: Endpoint["events"]) => {
  if (events.includes("*")) {
    return { channels: null, eventTypes: null };
  }
  const exact = exactEvents(events);
  return exact.length > 0
    ? { channels: null, eventTypes: exact }
    : {
        channels: events.map((event) =>
          event.endsWith(".*")
            ? `${PREFIX}${event.slice(0, -2)}`
            : `${TYPE}${event}`,
        ),
        eventTypes: null,
      };
};

export const readEvents = (
  endpoint: Pick<SvixEndpoint, "channels" | "eventTypes">,
): Endpoint["events"] => {
  const patterns = (endpoint.channels ?? []).flatMap((channel) =>
    channel.startsWith(PREFIX)
      ? [`${channel.slice(PREFIX.length)}.*`]
      : channel.startsWith(TYPE)
        ? [channel.slice(TYPE.length)]
        : [],
  );
  const events = patterns.length > 0 ? patterns : (endpoint.eventTypes ?? []);
  return Arr.isReadonlyArrayNonEmpty(events) ? events : ["*"];
};
