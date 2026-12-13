// RFC 8439 sections 2.1–2.8, with HChaCha20 for the 24-byte nonce profile.
import { permute, authenticateSegment } from "../../dist/cipher-rounds.js";
import { equalTags } from "./platform.js";

const CONSTANTS = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574];
function loadWords(state, offset, bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = 0; i < bytes.length / 4; i++) state[offset + i] = view.getUint32(i * 4, true);
}

function initialize(key, nonce) {
  const state = new Uint32Array(16);
  state.set(CONSTANTS);
  loadWords(state, 4, key);
  if (nonce.length === 24) {
    loadWords(state, 12, nonce.subarray(0, 16));
    const subkey = new Uint32Array(16);
    permute(state, subkey);
    state.set(subkey.subarray(0, 4), 4);
    state.set(subkey.subarray(12), 8);
    subkey.fill(0);
    state[12] = state[13] = 0;
    loadWords(state, 14, nonce.subarray(16));
  } else {
    loadWords(state, 13, nonce);
  }
  return state;
}

function block(state, counter, words) {
  state[12] = counter;
  permute(state, words);
  for (let i = 0; i < 16; i++) words[i] += state[i];
}

function xorStream(state, input, output) {
  const words = new Uint32Array(16);
  const source = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const dest = new DataView(output.buffer, output.byteOffset, output.byteLength);
  for (let offset = 0; offset < input.length; offset += 64) {
    block(state, 1 + offset / 64, words);
    const size = Math.min(64, input.length - offset);
    let j = 0;
    for (; j + 4 <= size; j += 4) {
      dest.setUint32(offset + j, source.getUint32(offset + j, true) ^ words[j >>> 2], true);
    }
    for (; j < size; j++) output[offset + j] = input[offset + j] ^ (words[j >>> 2] >>> (8 * (j % 4)));
  }
  words.fill(0);
}

const RADIX = 2 ** 22;
const MASK = RADIX - 1;

// Decode a 128-bit little-endian key into six radix-2^22 limbs.
function readLimbs(bytes, offset, out) {
  let accumulator = 0, bits = 0, limb = 0;
  for (let i = 0; i < 16; i++) {
    accumulator |= bytes[offset + i] << bits;
    bits += 8;
    if (bits >= 22) {
      out[limb++] = accumulator & MASK;
      accumulator >>>= 22;
      bits -= 22;
    }
  }
  out[5] = accumulator;
}

function carry(limbs) {
  let overflow = 0;
  for (let i = 0; i < 5; i++) {
    const n = limbs[i] + overflow;
    overflow = Math.floor(n / RADIX);
    limbs[i] = n & MASK;
  }
  const top = limbs[5] + overflow;
  limbs[5] = top & 0xfffff;
  return Math.floor(top / 0x100000);
}

function authenticate(oneTimeKey, aad, ciphertext) {
  const clamped = oneTimeKey.slice(0, 16);
  for (let i = 3; i < 16; i += 4) clamped[i] &= 15;
  for (let i = 4; i < 16; i += 4) clamped[i] &= 252;
  const r = new Float64Array(6), h = new Float64Array(6);
  const product = new Float64Array(6);
  readLimbs(clamped, 0, r);
  const lengths = new Uint8Array(16);
  const view = new DataView(lengths.buffer);
  for (const [i, length] of [aad.length, ciphertext.length].entries()) {
    view.setUint32(8 * i, length, true);
    view.setUint32(8 * i + 4, Math.floor(length / 2 ** 32), true);
  }
  // Each segment is independently zero-padded to 16 bytes before Poly1305.
  for (const segment of [aad, ciphertext, lengths]) authenticateSegment(h, r, segment);
  // Propagate the pending carry from limb 1, then normalize the folded low limb.
  for (let pass = 0; pass < 2; pass++) {
    const folded = carry(h);
    h[0] += 5 * folded;
  }
  product.set(h);
  product[0] += 5;
  const useReduced = -carry(product);
  for (let i = 0; i < 6; i++) h[i] = (h[i] & ~useReduced) | (product[i] & useReduced);
  const tag = new Uint8Array(16);
  let added = 0;
  for (let i = 0; i < 16; i++) {
    const bit = i * 8, limb = Math.floor(bit / 22), shift = bit % 22;
    const value = ((h[limb] | (h[limb + 1] << 22)) >>> shift) & 255;
    added += value + oneTimeKey[16 + i];
    tag[i] = added;
    added >>>= 8;
  }
  clamped.fill(0); r.fill(0); h.fill(0); product.fill(0);
  return tag;
}

export function chachaAead(operation, key, nonce, input, aad) {
  const state = initialize(key, nonce);
  const first = new Uint32Array(16);
  block(state, 0, first);
  const oneTimeKey = new Uint8Array(32);
  const view = new DataView(oneTimeKey.buffer);
  for (let i = 0; i < 8; i++) view.setUint32(4*i, first[i], true);
  first.fill(0);
  try {
    if (operation === "encrypt") {
      const sealed = new Uint8Array(input.length + 16);
      xorStream(state, input, sealed);
      sealed.set(authenticate(oneTimeKey, aad, sealed.subarray(0, input.length)), input.length);
      return sealed;
    }
    const ciphertext = input.subarray(0, input.length - 16);
    const tag = authenticate(oneTimeKey, aad, ciphertext);
    if (!equalTags(tag, input.subarray(ciphertext.length))) throw new Error("AEAD authentication failed");
    const plaintext = new Uint8Array(ciphertext.length);
    xorStream(state, ciphertext, plaintext);
    return plaintext;
  } finally {
    oneTimeKey.fill(0); state.fill(0);
  }
}
