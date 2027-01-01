import { Option, Result } from "effect";
import { IpNetwork, NetAddress } from "effect/net";
import {
  BLOCKED_HOST_SUFFIXES,
  BLOCKED_NETWORKS,
} from "../constants/network.ts";

const blocked = BLOCKED_NETWORKS.map((network) =>
  IpNetwork.fromStringUnsafe(network),
);

const unwrapMapped = (address: NetAddress.IpAddress): NetAddress.IpAddress =>
  NetAddress.isIpv6Address(address)
    ? Option.getOrElse(NetAddress.fromIpv4Mapped(address), () => address)
    : address;

const parseIp = (value: string) =>
  NetAddress.ipFromString(value.replace(/^\[|\]$/g, ""));

export const isPublicAddress = (value: string): boolean =>
  Result.match(parseIp(value), {
    onFailure: () => false,
    onSuccess: (parsed) => {
      const address = unwrapMapped(parsed);
      return !blocked.some(
        (network) =>
          NetAddress.isIpv4Address(network.address) ===
            NetAddress.isIpv4Address(address) &&
          IpNetwork.contains(network, address),
      );
    },
  });

export const isPublicHost = (hostname: string): boolean => {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (Result.isSuccess(parseIp(host))) {
    return isPublicAddress(host);
  }
  return (
    host.includes(".") &&
    !BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  );
};
