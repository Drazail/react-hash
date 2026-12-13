/* eslint linebreak-style: ["error", "windows"] */
/* eslint-disable no-use-before-define */

import Hash from './lib/index.js';
import { hostHashes } from './host.js';
import { sha3Bytes } from './lib/sha3.js';
import { encodeLongString } from './lib/core/Utf8.js';
import { wordBytes, decodeBytes, encodeBytes } from "../bytes/codecs.js";
import { extendedId, extendedDigest } from "../bytes/extended-digests.js";
import { sha3Bits } from './sha3-profiles.js';
import { SHA512_224Algo, SHA512_256Algo } from "./lib/sha512t.js";

const algorithms = new Map([
  ["MD5", Hash.MD5], ["SHA-1", Hash.SHA1], ["SHA-224", Hash.SHA224],
  ["SHA-256", Hash.SHA256], ["SHA-384", Hash.SHA384], ["SHA-512", Hash.SHA512],
  ["keccak", Hash.SHA3], ["SHA3", Hash.SHA3],
  ["SHA-512/224", SHA512_224Algo._createHelper(SHA512_224Algo)],
  ["SHA-512/256", SHA512_256Algo._createHelper(SHA512_256Algo)],
]);

export function hashWords(message, algorithm) {
  const hash = algorithms.get(algorithm);
  if (hash) return hash(message);
  const outputLength = sha3Bits(algorithm);
  if (outputLength) {
    let bytes = message;
    if (typeof message === "string") {
      bytes = encodeLongString(message) || wordBytes(Hash.enc.Utf8.parse(message));
    } else if (!(message instanceof Uint8Array)) {
      bytes = wordBytes(message);
    }
    return new Hash.lib.WordArray(sha3Bytes(bytes, outputLength));
  }
  throw new Error(`${algorithm} algorithm is not suported`);
}

/**
 *
 * @param {string} string
 * @param {string} algorithm
 */
const hashString = async (string, algorithm) => {
  const id = extendedId(algorithm);
  if (id) {
    const bytes = typeof string === "string" ? decodeBytes(string, "utf8") : wordBytes(string);
    return encodeBytes(await extendedDigest(bytes, id), "hex");
  }
  if (hostHashes && typeof string === 'string') {
    const result = hostHashes.digest(string, algorithm);
    if (result !== undefined) return result;
  }
  return Hash.format.Hex.stringify(hashWords(string, algorithm));
};

export default hashString;
