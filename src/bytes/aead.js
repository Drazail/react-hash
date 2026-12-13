import { byteView } from "./codecs.js";
import { entropyProvider } from "./platform.js";
import { randomBytes } from "./random.js";

const TAG_BYTES = 16;
const EMPTY = new Uint8Array(0);

// Each sender owns a freshly generated key. A receiver can export the bytes,
// but raw bytes cannot reconstruct a sender or reset its sequence.
class ChaCha20Sender {
  #key = randomBytes(32);
  #sequence = 0;
  #bytes = 0;

  exportKey() { return this.#key.slice(); }

  static seal(sender, plaintext, aad, transform) {
    if (!(sender instanceof ChaCha20Sender)) throw new TypeError("Expected a generated ChaCha20 sender");
    const total = sender.#bytes + plaintext.length + aad.length;
    if (sender.#sequence >= 1_000_000 || total > 2 ** 32) throw new RangeError("Rotate the ChaCha20 sender key");
    const nonce = new Uint8Array(12);
    new DataView(nonce.buffer).setUint32(8, sender.#sequence++, false);
    sender.#bytes = total;
    return seal("ChaCha20-Poly1305", sender.#key, nonce, plaintext, aad, transform);
  }
}

function nonceLength(profile) {
  switch (profile) {
    case "AES-128-GCM":
    case "AES-256-GCM":
    case "ChaCha20-Poly1305": return 12;
    case "XChaCha20-Poly1305": return 24;
    default: throw new RangeError("Unsupported AEAD profile");
  }
}

export function generateKey(profile) {
  nonceLength(profile);
  if (profile === "ChaCha20-Poly1305") return new ChaCha20Sender();
  return randomBytes(profile === "AES-128-GCM" ? 16 : 32);
}

async function transform(operation, profile, rawKey, nonce, input, aad) {
  const key = byteView(rawKey);
  const width = profile === "AES-128-GCM" ? 16 : 32;
  if (key.length !== width) throw new RangeError("Expected a " + width + "-byte AEAD key");
  const data = new Uint8Array(input);
  const additionalData = new Uint8Array(byteView(aad));
  if (profile === "AES-256-GCM" || profile === "AES-128-GCM") {
    const subtle = entropyProvider()?.subtle;
    if (!subtle) {
      const snapshot = key.slice();
      try {
        const { cipherAead, portableCipher } = await import("./cipher-kernel.js");
        return cipherAead(await portableCipher(), operation, profile, snapshot, nonce, data, additionalData);
      } finally { snapshot.fill(0); }
    }
    // Web Crypto copies raw key bytes on entry to importKey.
    const handle = await subtle.importKey("raw", new Uint8Array(key), "AES-GCM", false, [operation]);
    const params = { name: "AES-GCM", iv: nonce, additionalData, tagLength: 128 };
    return new Uint8Array(await subtle[operation](params, handle, data));
  }

  const privateKey = new Uint8Array(key);
  try {
    const { chachaAead } = await import("./chacha.js");
    return chachaAead(operation, privateKey, nonce, data, additionalData);
  } finally {
    privateKey.fill(0);
  }
}

async function seal(profile, key, nonce, plaintext, aad, backend) {
  const sealed = await backend("encrypt", profile, key, nonce, plaintext, aad);
  const packet = new Uint8Array(nonce.length + sealed.length);
  packet.set(nonce);
  packet.set(sealed, nonce.length);
  return packet;
}

async function encryptWith(backend, profile, key, plaintext, aad = EMPTY) {
  const prefix = nonceLength(profile);
  const bytes = byteView(plaintext);
  const context = byteView(aad);
  if (profile === "ChaCha20-Poly1305") return ChaCha20Sender.seal(key, bytes, context, backend);
  return seal(profile, key, randomBytes(prefix), bytes, context, backend);
}

async function decryptWith(backend, profile, key, packet, aad = EMPTY) {
  const prefix = nonceLength(profile);
  const bytes = byteView(packet);
  if (bytes.length < prefix + TAG_BYTES) throw new RangeError("Truncated AEAD packet");
  const nonce = bytes.slice(0, prefix);
  return backend("decrypt", profile, key, nonce, bytes.subarray(prefix), aad);
}
async function wasmTransform(operation,profile,rawKey,nonce,input,aad) {
  const key=byteView(rawKey).slice(),data=byteView(input).slice(),ad=byteView(aad).slice();
  try{
    const {cipherAead,portableCipher}=await import("./cipher-kernel.js");
    let module;
    if(typeof WebAssembly==="object"){
      try{module=await (await import("react-hash/dist/wasm-backend.mjs")).createWasmCipherModule();}catch{}
    }
    return cipherAead(module||await portableCipher(),operation,profile,key,nonce,data,ad);
  }finally{key.fill(0);data.fill(0);}
}
export const encrypt=(...args)=>encryptWith(transform,...args);
export const decrypt=(...args)=>decryptWith(transform,...args);
export const encryptWasm=(...args)=>encryptWith(wasmTransform,...args);
export const decryptWasm=(...args)=>decryptWith(wasmTransform,...args);
