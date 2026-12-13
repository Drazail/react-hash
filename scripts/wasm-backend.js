// HASH_WASM_BYTES is embedded from the binary built from src/wasm/hash.c.
import { sha3Bits, shakeRate, checkXofLength } from "../src/Hash/sha3-profiles.js";

import { kernelId, runDigest, kernelMac } from "../src/bytes/extended-digests.js";

export async function createWasmPqModule() {
  return (await import("./wasm-pq.mjs")).create();
}
export async function createWasmCipherModule() {
  return (await import("./wasm-cipher.mjs")).create();
}
export async function createWasmPublicKeyModule() {
  return (await import("./wasm-publickey.mjs")).create();
}
let digestCode;
export async function createWasmDigestModule() {
  if (!digestCode) digestCode = WebAssembly.compile(new Uint8Array(EXTRA_DIGEST_BYTES));
  const instance = new WebAssembly.Instance(await digestCode);
  return instance.exports;
}
const smallMacs = new Map([
  ["HmacRIPEMD160", 1],
  ["HmacMD5", 5],
  ["HmacSHA1", 6],
  ["HmacSHA224", 7],
  ["HmacSHA256", 8],
]);

const wideMacs = new Map([
  ["HmacSHA384", "SHA-384"],
  ["HmacSHA512", "SHA-512"],
  ["HmacSHA3", "keccak"],
  ["HMAC-SHA3-256", "SHA3-256"],
  ["HMAC-SHA3-512", "SHA3-512"],
]);
export async function createByteHasher(algorithm) {
  if (wideMacs.has(algorithm)) {
    const name = wideMacs.get(algorithm),
      digest = await createByteHasher(name),
      block = sha3Bits(name) ? 200 - sha3Bits(name) / 4 : name === "keccak" ? 72 : 128;
    return (bytes, key) => {
      const pad = new Uint8Array(block),
        short = key.length > block ? digest(key) : null;
      pad.set(short || key);
      if (short) short.fill(0);
      const input = new Uint8Array(block + bytes.length);
      let outer, inner;
      try {
        for (let i = 0; i < block; i++) pad[i] ^= 0x36;
        input.set(pad);
        input.set(bytes, block);
        inner = digest(input);
        outer = new Uint8Array(block + inner.length);
        for (let i = 0; i < block; i++) pad[i] ^= 0x36 ^ 0x5c;
        outer.set(pad);
        outer.set(inner, block);
        return digest(outer);
      } finally {
        pad.fill(0);
        input.fill(0);
        if (inner) inner.fill(0);
        if (outer) outer.fill(0);
      }
    };
  }
  const id = kernelId(algorithm);
  const mac = smallMacs.get(algorithm);
  if (id || mac) {
    const module = await createWasmDigestModule();
    if (mac) return (bytes, key) => kernelMac(module, mac, [bytes], key);
    return (bytes, length) => runDigest(module, id, [bytes], length);
  }
  const bits = sha3Bits(algorithm);
  const truncation =
    algorithm === "SHA-512/224" ? 224 : algorithm === "SHA-512/256" ? 256 : algorithm === "SHA-384" ? 384 : 0;
  const xof = algorithm === "SHAKE128" || algorithm === "SHAKE256";
  const isKeccak = xof || algorithm === "keccak" || bits !== 0;
  if (!isKeccak && !truncation && algorithm !== "SHA-512") throw new RangeError("Unknown Wasm hash");
  const module = await WebAssembly.compile(new Uint8Array(HASH_WASM_BYTES));
  const { exports: wasm } = await WebAssembly.instantiate(module);
  const outputSize = (bits || truncation || 512) / 8;
  const blockSize = xof ? shakeRate(algorithm) : isKeccak ? 200 - 2 * outputSize : 128;
  const capacity = 73728 - (73728 % blockSize);
  return (bytes, outputLength) => {
    if (xof) checkXofLength(outputLength);
    const start = wasm.reset(truncation || isKeccak);
    const input = new Uint8Array(wasm.memory.buffer, start, 73728);
    const aligned = bytes.length - (bytes.length % blockSize);
    const tail = bytes.subarray(aligned);
    const length = !isKeccak && tail.length >= blockSize - 16 ? 2 * blockSize : blockSize;
    try {
      for (let offset = 0; offset < aligned; offset += capacity) {
        const chunk = bytes.subarray(offset, Math.min(offset + capacity, aligned));
        input.set(chunk);
        wasm.absorb(isKeccak ? blockSize : 0, chunk.length);
      }
      input.fill(0, 0, length);
      input.set(tail);
      if (isKeccak) {
        input[tail.length] = xof ? 0x1f : bits ? 0x06 : 0x01;
        input[length - 1] |= 128;
      } else {
        input[tail.length] = 128;
        const view = new DataView(input.buffer, input.byteOffset);
        view.setUint32(length - 8, Math.floor(bytes.length / 2 ** 29), false);
        view.setUint32(length - 4, bytes.length * 8, false);
      }
      wasm.absorb(isKeccak ? blockSize : 0, length);
      if (xof) {
        const output = new Uint8Array(outputLength);
        for (let offset = 0; offset < outputLength; offset += blockSize) {
          const count = Math.min(blockSize, outputLength - offset);
          output.set(new Uint8Array(input.buffer, wasm.squeeze(offset !== 0), count), offset);
        }
        return output;
      }
      return new Uint8Array(input.buffer, wasm.digest(isKeccak), outputSize).slice();
    } finally {
      input.fill(0, 0, Math.max(length, Math.min(capacity, aligned)));
      wasm.clear();
    }
  };
}

let wideCode;
export async function createWideModule() {
  if (!wideCode) wideCode = WebAssembly.compile(new Uint8Array(HASH_WASM_BYTES));
  return new WebAssembly.Instance(await wideCode).exports;
}
export function wideStream(wasm, name, requested, xofSuffix = 31) {
  const xof = name === "SHAKE128" || name === "SHAKE256",
    bits = sha3Bits(name);
  const profiles = { "SHA-384": 384, "SHA-512": 512, "SHA-512/224": 224, "SHA-512/256": 256 };
  const sha = Object.prototype.hasOwnProperty.call(profiles, name) ? profiles[name] : 0;
  if (!sha && !bits && !xof && name !== "keccak" && name !== "SHA3") throw new RangeError("Unknown digest");
  if (xof) checkXofLength(requested);
  else if (requested !== undefined) throw new RangeError("This digest has a fixed output length");
  const rate = xof ? shakeRate(name) : sha ? 128 : 200 - (bits || 512) / 4;
  const size = xof ? requested : (sha || bits || 512) / 8;
  const io = new Uint8Array(wasm.memory.buffer, wasm.reset(sha || 1), 73728);
  const cap = io.length - (io.length % rate);
  let total = 0,
    used = 0,
    touched = 0;
  return {
    update(bytes) {
      total += bytes.length;
      if (!Number.isSafeInteger(total)) throw new RangeError("Digest stream too long");
      for (let i = 0; i < bytes.length; ) {
        const n = Math.min(cap - used, bytes.length - i);
        io.set(bytes.subarray(i, i + n), used);
        i += n;
        used += n;
        touched = Math.max(touched, used);
        if (used === cap) {
          wasm.absorb(sha ? 0 : rate, cap);
          used = 0;
        }
      }
    },
    finish() {
      const blocks = used - (used % rate);
      if (blocks) {
        wasm.absorb(sha ? 0 : rate, blocks);
        io.copyWithin(0, blocks, used);
        used -= blocks;
      }
      const len = sha && used >= rate - 16 ? rate * 2 : rate;
      io.fill(0, used, len);
      io[used] = sha ? 128 : xof ? xofSuffix : bits ? 6 : 1;
      touched = Math.max(touched, len);
      if (sha) {
        const v = new DataView(io.buffer, io.byteOffset);
        v.setUint32(len - 8, Math.floor(total / 2 ** 29));
        v.setUint32(len - 4, total * 8);
      } else io[len - 1] |= 128;
      wasm.absorb(sha ? 0 : rate, len);
      if (!xof) return new Uint8Array(io.buffer, wasm.digest(!sha), size).slice();
      const out = new Uint8Array(size);
      for (let i = 0; i < size; i += rate)
        out.set(new Uint8Array(io.buffer, wasm.squeeze(i !== 0), Math.min(rate, size - i)), i);
      return out;
    },
    clear() {
      io.fill(0, 0, touched);
      wasm.clear();
    },
  };
}
// Retain the earlier adapter contract for direct module consumers.
export async function createHasher(isKeccak) {
  const digest = await createByteHasher(isKeccak ? "keccak" : "SHA-512");
  const encoder = new TextEncoder();
  return (message) => {
    let hex = "";
    for (const byte of digest(encoder.encode(message))) hex += (byte + 256).toString(16).slice(1);
    return hex;
  };
}
