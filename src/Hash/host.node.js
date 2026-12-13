import { createHash, createHmac, getHashes } from "node:crypto";
import { assertWellFormed } from "./assertWellFormed.js";

const hashes = new Map(), macs = new Map();
const available = new Set(getHashes());
for (const name of ["MD5", "SHA-1", "SHA-224", "SHA-256", "SHA-384", "SHA-512"]) {
  const compact = name.replace("-", "");
  const native = compact.toLowerCase();
  if (available.has(native)) {
    hashes.set(name, native);
    macs.set("Hmac" + compact, native);
  }
}

function finish(hash, message) {
  if (typeof message === "string") {
    assertWellFormed(message);
    return hash.update(message).digest("hex");
  }
  return new Uint8Array(hash.update(message).digest());
}

export const hostHashes = {
  digest(message, algorithm) {
    const name = hashes.get(algorithm);
    if (name) return finish(createHash(name), message);
  },
  hmac(message, key, algorithm) {
    const name = macs.get(algorithm);
    if (!name) return;
    if (typeof key === "string") assertWellFormed(key);
    return finish(createHmac(name, key), message);
  },
};
