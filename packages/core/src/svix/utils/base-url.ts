import { Redacted } from "effect";
import { SVIX_DEFAULT_URL, SVIX_REGIONS } from "../constants/svix.ts";
import type { SvixOptions } from "../types/options.ts";

export const svixBaseUrl = ({ token, baseUrl }: SvixOptions): string => {
  if (baseUrl !== undefined) {
    return baseUrl;
  }
  const suffix = Redacted.value(token).split(".").at(-1);
  const region = SVIX_REGIONS.find((name) => name === suffix);
  return region === undefined
    ? SVIX_DEFAULT_URL
    : `https://api.${region}.svix.com`;
};
