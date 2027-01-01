import { Effect } from "effect";
import { InvalidEndpointUrl } from "../errors/webhooks.ts";
import { isPublicHost } from "./network.ts";

export const validateEndpointUrl = Effect.fnUntraced(function* (
  input: string,
  options: { readonly allowPrivateNetworks: boolean },
): Effect.fn.Return<string, InvalidEndpointUrl> {
  const url = URL.parse(input);
  if (url === null || !["http:", "https:"].includes(url.protocol)) {
    return yield* new InvalidEndpointUrl({ url: input, reason: "malformed" });
  }
  if (url.username !== "" || url.password !== "") {
    return yield* new InvalidEndpointUrl({
      url: `${url.origin}${url.pathname}`,
      reason: "credentials",
    });
  }
  if (!options.allowPrivateNetworks) {
    if (url.protocol !== "https:") {
      return yield* new InvalidEndpointUrl({ url: input, reason: "insecure" });
    }
    if (!isPublicHost(url.hostname)) {
      return yield* new InvalidEndpointUrl({
        url: input,
        reason: "private_network",
      });
    }
  }
  return url.href;
});
