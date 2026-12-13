import { fipsMacBits, sha3Mac } from "../bytes/sha3-macs.js";
import Hash from "./lib/index.js";
import { hostHashes } from "./host.js";
import { decodeBytes, encodeBytes, wordBytes } from "../bytes/codecs.js";
import { portableRipemdMac } from "../bytes/extended-digests.js";

const legacyAlgorithms = new Map([
  ["HmacMD5", Hash.algo.MD5],
  ["HmacSHA3", Hash.algo.SHA3],
  ["HmacSHA1", Hash.algo.SHA1],
  ["HmacSHA224", Hash.algo.SHA224],
  ["HmacSHA256", Hash.algo.SHA256],
  ["HmacSHA384", Hash.algo.SHA384],
  ["HmacSHA512", Hash.algo.SHA512],
]);

function legacyHmac(key, algorithm) {
  const hasher = legacyAlgorithms.get(algorithm);
  if (!hasher) throw new Error(`${algorithm} algorithm is not suported`);
  return new Hash.algo.HMAC(hasher, key);
}

export function legacyHmacBatch(messages, key, algorithm) {
  if (algorithm === "HmacRIPEMD160" || fipsMacBits(algorithm)) return Promise.all(messages.map(m => JSHmac(m, key, algorithm)));
  const hmac = legacyHmac(key, algorithm);
  return messages.map((message, index) => {
    if (index > 0) hmac.reset();
    return Hash.format.Hex.stringify(hmac.finalize(message));
  });
}

export function hmacWords(message, key, algorithm) {
  return legacyHmac(key, algorithm).finalize(message);
}

export default async function JSHmac(message, key, algorithm) {
  const bits = fipsMacBits(algorithm);
  if (algorithm === "HmacRIPEMD160" || bits) {
    const bytes = typeof message === "string" ? decodeBytes(message, "utf8") : wordBytes(message);
    const secret = typeof key === "string" ? decodeBytes(key, "utf8") : wordBytes(key);
    try { return encodeBytes(bits ? sha3Mac(bytes, secret, bits) : await portableRipemdMac(bytes, secret), "hex"); }
    finally { secret.fill(0); }
  }
  if (hostHashes && typeof message === "string" && typeof key === "string") {
    const result = hostHashes.hmac(message, key, algorithm);
    if (result !== undefined) return result;
  }
  return Hash.format.Hex.stringify(hmacWords(message, key, algorithm));
}
