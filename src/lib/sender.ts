import { isIP } from "node:net";
import { keyedHash } from "@/lib/keyedHash";

const DAY = 24 * 60 * 60_000;

/** How long a sender can be recognised, and how long a block lasts. */
export const SENDER_LIFETIME_MS = 30 * DAY;

/**
 * Code that identifies a sender to one recipient. The recipient is part of the
 * hash, so codes can't be used to link a sender across inboxes.
 *
 * Returns null when the IP is unknown: a shared code would let one block stop
 * every such sender.
 */
export function getSenderHash(ip: string, recipientId: string): string | null {
  const network = getNetwork(ip);
  return network && keyedHash(`sender|${recipientId}|${network}`);
}

/** IPv6 devices change address within their /64 network, so use only that. */
function getNetwork(ip: string): string | null {
  const address = ip.replace(/^::ffff:(?=\d+\.)/i, "");
  if (isIP(address) === 4) {
    return address;
  }
  if (isIP(address) !== 6) {
    return null;
  }
  // URL rewrites the address in its standard short form.
  const host = new URL(`http://[${address.split("%")[0]}]`).hostname;
  const [head, tail] = host.slice(1, -1).split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const zeros = Array(8 - start.length - end.length).fill("0");
  return [...start, ...zeros, ...end].slice(0, 4).join(":");
}
