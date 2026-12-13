import { byteView } from "./codecs.js";
import { chachaAead } from "./chacha.js";

export async function chachaTransform(operation, profile, rawKey, nonce, input, aad) {
  const key = byteView(rawKey);
  if (key.length !== 32) throw new RangeError("Expected a 32-byte AEAD key");
  const data = new Uint8Array(input), additionalData = new Uint8Array(byteView(aad));
  const privateKey = new Uint8Array(key);
  try {
    return chachaAead(operation, privateKey, nonce, data, additionalData);
  } finally {
    privateKey.fill(0);
  }
}
