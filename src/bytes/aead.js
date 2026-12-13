import { byteView } from "./codecs.js";
import { aesTransform, prepareWith } from "./aes-gcm.js";
import { encryptWith, decryptWith } from "./aead-packet.js";
export { generateKey } from "./aead-packet.js";

async function portableAes(...args) {
  const { cipherAead, portableCipher } = await import("./cipher-kernel.js");
  return cipherAead(await portableCipher(), ...args);
}
function transform(operation, profile, key, nonce, input, aad) {
  if (profile === "AES-128-GCM" || profile === "AES-256-GCM") {
    return aesTransform(portableAes, operation, profile, key, nonce, input, aad);
  }
  // Snapshot caller-owned bytes before loading the portable implementation.
  const owned = byteView(key).slice(), data = byteView(input).slice(), context = byteView(aad).slice();
  return import("./chacha-transform.js").then(({ chachaTransform }) =>
    chachaTransform(operation, profile, owned, nonce, data, context)).finally(() => owned.fill(0));
}
export const prepareAesGcmKey = (profile, key) => prepareWith(transform, profile, key);
export const encrypt=(...args)=>encryptWith(transform,...args);
export const decrypt=(...args)=>decryptWith(transform,...args);
export { encryptWasm, decryptWasm } from "./aead-wasm-operations.js";
