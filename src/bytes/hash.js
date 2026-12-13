import { fipsMacBits, sha3Mac } from "./sha3-macs.js";
import { hashWords } from "../Hash/JSHash.js";
import { hostHashes } from "../Hash/host.js";
import { hmacWords } from "../Hash/JSHmac.js";
import WordArray from "../Hash/lib/core/WordArray.js";
import { byteView, wordBytes } from "./codecs.js";
import { equalTags } from "./platform.js";
import { sha3Bits } from "../Hash/sha3-profiles.js";
import { sha3Bytes, shakeBytes } from "../Hash/lib/sha3.js";
import { extendedId, extendedDigest, portableRipemdMac } from "./extended-digests.js";

export async function xofBytes(message, algorithm, outputLength) {
  if (algorithm === "BLAKE3") {
    if (outputLength === undefined) throw new RangeError("Specify the output length in bytes");
    return extendedDigest(message, extendedId(algorithm), outputLength);
  }
  return shakeBytes(byteView(message), algorithm, outputLength);
}

export async function digestBytes(message, algorithm, options) {
  const id = extendedId(algorithm);
  if (id) return extendedDigest(message, id, options?.outputLength);
  const bytes = byteView(message);
  const bits = sha3Bits(algorithm);
  if (bits) return sha3Bytes(bytes, bits);
  const result = hostHashes?.digest(bytes, algorithm);
  if (result !== undefined) return result;
  return wordBytes(hashWords(bytes, algorithm));
}

export async function hmacBytes(message, key, algorithm) {
  if (algorithm === "HmacRIPEMD160") return portableRipemdMac(message, key);
  const bytes = byteView(message);
  const keyBytes = byteView(key);
  const bits = fipsMacBits(algorithm);
  if (bits) return sha3Mac(bytes, keyBytes, bits);
  const result = hostHashes?.hmac(bytes, keyBytes, algorithm);
  if (result !== undefined) return result;
  return wordBytes(hmacWords(bytes, new WordArray(keyBytes), algorithm));
}

export async function verifyHmac(message, key, algorithm, tag) {
  const supplied = byteView(tag);
  // All supported full tags fit in 64 bytes. Snapshot only that bounded amount
  // before the first await, including when the caller supplied a Node Buffer.
  const expected = supplied.length <= 64 ? new Uint8Array(supplied) : null;
  const actual = await hmacBytes(message, key, algorithm);
  return expected !== null && equalTags(actual, expected);
}
