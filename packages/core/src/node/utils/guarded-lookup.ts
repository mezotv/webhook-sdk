import { lookup, type LookupAddress } from "node:dns";
import type { LookupFunction } from "node:net";
import { isPublicAddress } from "../../index.ts";

export const guardedLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error !== null) {
      callback(error, [] satisfies Array<LookupAddress>);
      return;
    }
    const first = addresses[0];
    const blocked = addresses.find(({ address }) => !isPublicAddress(address));
    if (first === undefined || blocked !== undefined) {
      callback(
        new Error(`${hostname} resolves to a private network address`),
        [],
      );
      return;
    }
    if (options.all) {
      callback(null, addresses);
    } else {
      callback(null, first.address, first.family);
    }
  });
};
