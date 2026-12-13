import { byteView } from "./codecs.js";
import { entropyProvider } from "./platform.js";
import { encryptWith, decryptWith } from "./aead-packet.js";
const EMPTY = new Uint8Array(0);
const TAG_BYTES = 16;

function webAesBuffer(subtle, operation, handle, nonce, data, additionalData) {
  const params = { name: "AES-GCM", iv: nonce, additionalData, tagLength: 128 };
  return subtle[operation](params, handle, data);
}

// Explicit caller ownership avoids a process-wide cache of encryption keys.
export async function prepareWith(transform, profile, rawKey) {
  if (profile !== "AES-128-GCM" && profile !== "AES-256-GCM")
    throw new RangeError("Expected an AES-GCM profile");
  const view = byteView(rawKey);
  if (view.length !== (profile === "AES-128-GCM" ? 16 : 32))
    throw new RangeError("Unexpected AES-GCM key length");
  const subtle = entropyProvider()?.subtle;
  const owned = view.slice();
  let key = owned;
  if (subtle) {
    try {
      key = await subtle.importKey("raw", owned, "AES-GCM", false, ["encrypt", "decrypt"]);
    } finally {
      owned.fill(0);
    }
  }
  async function useKey(operation, profile, key, nonce, data, aad) {
    if (!key) throw new Error("AES-GCM key is closed");
    if (subtle) return new Uint8Array(await webAesBuffer(subtle, operation, key, nonce, new Uint8Array(data), new Uint8Array(aad)));
    return transform(operation, profile, key, nonce, data, aad);
  }
  // Returning the original Web Crypto promise avoids an extra completion step
  // on WebKit. Keep malformed-input failures asynchronous on both backends.
  function decryptBuffer(packet, aad = EMPTY) {
    try {
      if (!key) throw new Error("AES-GCM key is closed");
      const bytes = byteView(packet);
      if (bytes.length < 12 + TAG_BYTES) throw new RangeError("Truncated AEAD packet");
      const nonce = bytes.slice(0, 12), body = bytes.subarray(12), context = byteView(aad);
      if (subtle) return webAesBuffer(subtle, "decrypt", key, nonce, new Uint8Array(body), new Uint8Array(context));
      return transform("decrypt", profile, key, nonce, body, context).then(result => result.buffer);
    } catch (error) {
      return Promise.reject(error);
    }
  }
  return Object.freeze({
    encrypt: (plaintext, aad) => encryptWith(useKey, profile, key, plaintext, aad),
    decrypt: async (packet, aad) => new Uint8Array(await decryptBuffer(packet, aad)),
    decryptBuffer,
    close() {
      if (!subtle && key) key.fill(0);
      key = null;
    },
  });
}

export async function aesTransform(fallback, operation, profile, rawKey, nonce, input, aad) {
  const key = byteView(rawKey);
  const width = profile === "AES-128-GCM" ? 16 : 32;
  if (key.length !== width) throw new RangeError("Expected a " + width + "-byte AEAD key");
  const data = new Uint8Array(input);
  const additionalData = new Uint8Array(byteView(aad));
  const subtle = entropyProvider()?.subtle;
  if (!subtle) {
    const snapshot = key.slice();
    try {
      return await fallback(operation, profile, snapshot, nonce, data, additionalData);
    } finally { snapshot.fill(0); }
  }
  // Web Crypto copies raw key bytes on entry to importKey.
  const handle = await subtle.importKey("raw", new Uint8Array(key), "AES-GCM", false, [operation]);
  const params = { name: "AES-GCM", iv: nonce, additionalData, tagLength: 128 };
  return new Uint8Array(await subtle[operation](params, handle, data));
}
