import { entropyProvider } from "./platform.js";

export function randomBytes(length) {
  if (!Number.isSafeInteger(length) || length < 0 || length > 0x7fffffff) {
    throw new RangeError("Expected a byte length between 0 and 2147483647");
  }
  if (length === 0) return new Uint8Array(0);

  const provider = entropyProvider();
  if (!provider || typeof provider.getRandomValues !== "function") {
    throw new Error("Secure random bytes require crypto.getRandomValues");
  }
  const bytes = new Uint8Array(length);
  for (let offset = 0; offset < length; offset += 65536) {
    provider.getRandomValues(bytes.subarray(offset, offset + 65536));
  }
  return bytes;
}
