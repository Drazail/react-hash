import {
  JSHash as portableHash,
  digestBytes as portableDigest,
  xofBytes as portableXof,
  encodeBytes,
} from "react-hash/core";
import { assertWellFormed } from "../src/Hash/assertWellFormed.js";
import { sha3Bits, shakeRate, checkXofLength } from "../src/Hash/sha3-profiles.js";
import { byteView } from "../src/bytes/codecs.js";
import { extendedId, kernelId, digestLength } from "../src/bytes/extended-digests.js";
import { hmacBytes as portableMac } from "react-hash/core";

export * from "react-hash/core";

import { deriveHkdf, derivePbkdf2, wideHkdf } from "../src/bytes/kdf.js";
async function derivationModule() {
  if (typeof WebAssembly === "object") {
    try {
      const { createWasmDigestModule } = await import("./wasm-backend.mjs");
      return await createWasmDigestModule();
    } catch {
      /* Fall through to the equivalent portable implementation. */
    }
  }
  const { createDigestModule } = await import("../src/wasm/digests.generated.js");
  return createDigestModule();
}
export async function hkdfSha256(ikm, salt, info, length) {
  return deriveHkdf(derivationModule, ikm, salt, info, length);
}
async function wideMac(name) {
  return (typeof WebAssembly === "object" && await getBackend(name)) || ((msg, key) => portableMac(msg, key, name));
}
export const hkdfSha384 = (...args) => wideHkdf(wideMac, 48, ...args);
export const hkdfSha512 = (...args) => wideHkdf(wideMac, 64, ...args);
export async function pbkdf2(password, salt, options) {
  return derivePbkdf2(derivationModule, password, salt, options, wideMac);
}
import { deriveArgon, createRecord, verifyRecord } from "../src/bytes/argon2.js";
export const argon2id = (password, salt, options) => deriveArgon(derivationModule, password, salt, options);
export const hashPassword = (password, options) => createRecord(derivationModule, password, options);
export const verifyPassword = (password, record) => verifyRecord(derivationModule, password, record);
import { streamWith } from "../src/bytes/stream.js";
async function wideState(name, length) {
  if (kernelId(name) || typeof WebAssembly !== "object") return;
  let wasm, backend;
  try {
    backend = await import("./wasm-backend.mjs");
    wasm = await backend.createWideModule();
  } catch {
    return;
  }
  return backend.wideStream(wasm, name, length);
}
export const digestStream = (chunks, algorithm, options) =>
  streamWith(derivationModule, chunks, algorithm, options, wideState);
import { customSpongeFunctions } from "../src/bytes/sha3-macs.js";
import { spongeStream } from "../src/Hash/lib/sha3.js";
export const { cshake128, cshake256, kmac128, kmac256 } = customSpongeFunctions(async (rate, suffix, length) => {
  if (typeof WebAssembly === "object") {
    let wasm, backend;
    try { backend = await import("./wasm-backend.mjs"); wasm = await backend.createWideModule(); } catch {}
    if (wasm) return backend.wideStream(wasm, rate === 168 ? "SHAKE128" : "SHAKE256", length, suffix);
  }
  return spongeStream(rate, suffix, length);
});
import { curveFunctions } from "../src/bytes/curve25519.js";
export const {
  x25519,
  x25519PublicKey,
  generateX25519KeyPair,
  ed25519PublicKey,
  ed25519Sign,
  ed25519Verify,
  generateEd25519KeyPair,
} = curveFunctions(derivationModule, digestStream);
import { pqFunctions, portablePq, portableMath } from "../src/bytes/pq.js";
import { portableCipher, cipherAead } from "../src/bytes/cipher-kernel.js";
function optionalModule(method, fallback) {
  return async function () {
    if (typeof WebAssembly === "object") {
      try {
        return await (await import("./wasm-backend.mjs"))[method]();
      } catch {}
    }
    return fallback();
  };
}
const mathModule = optionalModule("createWasmPublicKeyModule", portableMath);
const cipherModule = optionalModule("createWasmCipherModule", portableCipher);
async function publicKeySha256(message) {
  const input = byteView(message).slice();
  try {
    const hash = typeof WebAssembly === "object" && (await getBackend("SHA-256"));
    return hash ? hash(input) : await portableDigest(input, "SHA-256");
  } finally {
    input.fill(0);
  }
}
async function pqModule() {
  if (typeof WebAssembly === "object") {
    try {
      return await (await import("./wasm-backend.mjs")).createWasmPqModule();
    } catch {}
  }
  return portablePq();
}
export const {
  p384PublicKey, generateP384KeyPair, p384Agree, p384Sign, p384Verify, p521PublicKey, generateP521KeyPair, p521Agree, p521Sign, p521Verify,
  p256PublicKey,
  generateP256KeyPair,
  p256Agree,
  p256Sign,
  p256Verify,
  generateMlKem768KeyPair,
  mlKem768Encapsulate,
  mlKem768Decapsulate,
  generateMlDsa65KeyPair,
  mlDsa65Sign,
  mlDsa65Verify,
  generateSlhDsaShake128sKeyPair,
  slhDsaShake128sSign,
  slhDsaShake128sVerify,
} = pqFunctions(pqModule, mathModule, publicKeySha256, (msg, name) => digestStream([byteView(msg).slice()], name));
import { hpkeFunctions } from "../src/bytes/hpke.js";
async function hpkeCipher(operation, profile, key, nonce, input, aad) {
  return cipherAead(await cipherModule(), operation, profile, key, nonce, input, aad);
}
async function hpkeSponge(name, bytes, length) {
  const hash = await getBackend(name);
  if (hash) return hash(bytes, length);
  return name === "SHAKE256" ? portableXof(bytes, name, length) : portableDigest(bytes, name);
}
export const { generateHpkeKeyPair, setupHpkeSender, setupHpkeRecipient, hpkeSeal, hpkeOpen } = hpkeFunctions(
  derivationModule,
  pqModule,
  hpkeCipher,
  hpkeSponge,
  mathModule,
);
import { streamFunctions, wrapFunctions } from "../src/bytes/cipher-kernel.js";
export const { aesWrapKey, aesUnwrapKey } = wrapFunctions(cipherModule);
export const { createSecretStreamPush, createSecretStreamPull } = streamFunctions(cipherModule);
import { rsaFunctions } from "../src/bytes/rsa.js";
export const { generateRsaKeyPair, rs256Verify, rsaPssSign, rsaPssVerify, rsaOaepEncrypt, rsaOaepDecrypt } = rsaFunctions(
  mathModule,
  publicKeySha256,
  (msg, name) => digestStream([byteView(msg).slice()], name),
);
const backends = new Map();

async function prepare(algorithm) {
  try {
    const backend = await import("./wasm-backend.mjs");
    return await backend.createByteHasher(algorithm);
  } catch {
    // A browser policy or unavailable chunk may prevent Wasm from initializing.
    return null;
  }
}

function getBackend(algorithm) {
  if (!backends.has(algorithm)) backends.set(algorithm, prepare(algorithm));
  return backends.get(algorithm);
}

function acceleratedDigest(algorithm) {
  return (
    kernelId(algorithm) ||
    sha3Bits(algorithm) ||
    ["SHA-384", "SHA-512", "keccak", "SHA-512/224", "SHA-512/256"].includes(algorithm)
  );
}

export async function JSHash(message, algorithm) {
  if (
    typeof message !== "string" ||
    message.length < 65536 ||
    (algorithm !== "SHA-512" && algorithm !== "keccak" && !acceleratedDigest(algorithm)) ||
    typeof WebAssembly !== "object" ||
    typeof TextEncoder !== "function"
  ) {
    return portableHash(message, algorithm);
  }

  assertWellFormed(message);
  const hash = await getBackend(algorithm);
  return hash
    ? encodeBytes(hash(new TextEncoder().encode(message)), "hex")
    : portableHash(message, algorithm);
}

export async function digestBytes(message, algorithm, options) {
  const bytes = byteView(message);
  const id = extendedId(algorithm);
  const length = id ? digestLength(id, options?.outputLength) : undefined;
  if (bytes.length < 65536 || !acceleratedDigest(algorithm) || typeof WebAssembly !== "object") {
    return portableDigest(bytes, algorithm, options);
  }
  const snapshot = bytes.slice();
  const hash = await getBackend(algorithm);
  return hash ? hash(snapshot, length) : portableDigest(snapshot, algorithm, { outputLength: length });
}

export async function hmacBytes(message, key, algorithm) {
  const eligible = [
    "HMAC-SHA3-256", "HMAC-SHA3-512", "HmacRIPEMD160",
    "HmacMD5",
    "HmacSHA1",
    "HmacSHA224",
    "HmacSHA256",
    "HmacSHA384",
    "HmacSHA512",
    "HmacSHA3",
  ].includes(algorithm);
  if (!eligible || typeof WebAssembly !== "object" || byteView(message).length < 65536)
    return portableMac(message, key, algorithm);
  const snapshot = byteView(message).slice(),
    secret = byteView(key).slice();
  try {
    const mac = await getBackend(algorithm);
    return mac ? mac(snapshot, secret) : await portableMac(snapshot, secret, algorithm);
  } finally {
    secret.fill(0);
  }
}

export async function xofBytes(message, algorithm, outputLength) {
  const bytes = byteView(message);
  if (algorithm !== "BLAKE3") shakeRate(algorithm);
  checkXofLength(outputLength);
  if (Math.max(bytes.length, outputLength) < 65536 || typeof WebAssembly !== "object") {
    return portableXof(bytes, algorithm, outputLength);
  }
  const snapshot = bytes.slice();
  const hash = await getBackend(algorithm);
  return hash ? hash(snapshot, outputLength) : portableXof(snapshot, algorithm, outputLength);
}
