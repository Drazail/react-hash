import { byteView } from "./codecs.js";

const profiles = new Map([
  ["RIPEMD-160", 1],
  ["BLAKE2s", 2],
  ["BLAKE2b", 3],
  ["BLAKE3", 4],
]);
const sizes = [0, 20, 32, 64, 32, 16, 20, 28, 32];
const classic = new Map([
  ["MD5", 5],
  ["SHA-1", 6],
  ["SHA-224", 7],
  ["SHA-256", 8],
]);
export function kernelId(name) {
  return profiles.get(name) || classic.get(name);
}
export function extendedId(name) {
  return profiles.get(name);
}

export function digestLength(id, length = sizes[id]) {
  if (
    !id ||
    !Number.isSafeInteger(length) ||
    length < 0 ||
    length > 0xffffffff ||
    ((id === 1 || id >= 5) && length !== sizes[id]) ||
    ((id === 2 || id === 3) && (!length || length > sizes[id]))
  ) {
    throw new RangeError("Invalid output length for digest profile");
  }
  return length;
}

// A stream owns its module. One-shot calls may reuse one synchronously.
export function beginDigest(module, id, length) {
  const offset = module.begin(id, digestLength(id, length));
  const buffer = new Uint8Array(module.memory.buffer, offset, 65536);
  let touched = 0;
  return {
    update(bytes) {
      for (let i = 0; i < bytes.length; i += buffer.length) {
        const part = bytes.subarray(i, i + buffer.length);
        touched = Math.max(touched, part.length);
        buffer.set(part);
        module.update(part.length);
      }
    },
    finish() {
      module.finish();
      const output = new Uint8Array(length);
      for (let i = 0; i < length; i += buffer.length) {
        const count = Math.min(buffer.length, length - i);
        touched = Math.max(touched, count);
        module.read_output(count);
        output.set(buffer.subarray(0, count), i);
      }
      return output;
    },
    clear() {
      buffer.fill(0, 0, touched);
      module.clear_ctx();
    },
  };
}

export function runDigest(module, id, parts, length) {
  const state = beginDigest(module, id, digestLength(id, length));
  try {
    for (const part of parts) state.update(part);
    return state.finish();
  } finally {
    state.clear();
  }
}

export function kernelMac(module, id, parts, key) {
  const pad = new Uint8Array(64);
  if (key.length > 64) {
    const short = runDigest(module, id, [key]);
    pad.set(short);
    short.fill(0);
  } else pad.set(key);
  let inner;
  try {
    for (let i = 0; i < 64; i++) pad[i] ^= 0x36;
    inner = runDigest(module, id, [pad, ...parts]);
    for (let i = 0; i < 64; i++) pad[i] ^= 0x36 ^ 0x5c;
    return runDigest(module, id, [pad, inner]);
  } finally {
    pad.fill(0);
    if (inner) inner.fill(0);
  }
}

let portable;
async function loadPortable() {
  const { createDigestModule } = await import("../wasm/digests.generated.js");
  if (!portable) portable = createDigestModule();
  return portable;
}
export async function extendedDigest(input, id, length) {
  const size = digestLength(id, length);
  const view = byteView(input);
  if (portable) return runDigest(portable, id, [view], size);
  const snapshot = view.slice();
  return runDigest(await loadPortable(), id, [snapshot], size);
}
export async function portableRipemdMac(input, key) {
  const bytes = byteView(input),
    secret = byteView(key);
  if (portable) return kernelMac(portable, 1, [bytes], secret);
  const message = bytes.slice(),
    ownedKey = secret.slice();
  try {
    return kernelMac(await loadPortable(), 1, [message], ownedKey);
  } finally {
    ownedKey.fill(0);
  }
}
