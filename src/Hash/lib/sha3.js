/* eslint linebreak-style: ["error", "windows"] */

import {
  WordArray,
  Hasher,
} from './core/core.js';

import { permute } from "../../../dist/keccak-permutation.js";
import { shakeRate, checkXofLength } from "../sha3-profiles.js";

function swapEndian(word) {
  return (((word << 8) | (word >>> 24)) & 0x00ff00ff)
    | (((word << 24) | (word >>> 8)) & 0xff00ff00);
}

import { gather, scatter } from "../keccak-lanes.js";

function absorbLanes(state, view, offset, length) {
  for (let i = 0; i < length; i += 8) {
    const low = view.getUint32(offset + i, true);
    const high = view.getUint32(offset + i + 4, true);
    state[i / 4] ^= gather(low) | (gather(high) << 16);
    state[i / 4 + 1] ^= gather(low >>> 1) | (gather(high >>> 1) << 16);
  }
}

// Fixed-output FIPS 202 profiles squeeze less than one rate block.
export function sha3Bytes(bytes, bits) {
  if (bits !== 224 && bits !== 256 && bits !== 384 && bits !== 512) {
    throw new RangeError("Unsupported SHA-3 output length");
  }
  return spongeBytes(bytes, 200 - bits / 4, 0x06, bits / 8);
}

export function shakeBytes(bytes, algorithm, length) {
  checkXofLength(length);
  return spongeBytes(bytes, shakeRate(algorithm), 0x1f, length);
}

function spongeBytes(bytes, rate, suffix, length) {
  const state = new Int32Array(50);
  const scratch = new Int32Array(50);
  const input = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const full = bytes.length - bytes.length % rate;
  for (let offset = 0; offset < full; offset += rate) {
    absorbLanes(state, input, offset, rate);
    permute(state, scratch);
  }
  // The permutation overwrites scratch on its first round. Use those same
  // bytes for the final padded block, clearing any preceding round's data.
  const tail = new Uint8Array(scratch.buffer, 0, rate);
  if (full) tail.fill(0);
  tail.set(full ? bytes.subarray(full) : bytes);
  tail[bytes.length - full] = suffix;
  tail[rate - 1] |= 0x80;
  absorbLanes(state, new DataView(tail.buffer), 0, rate);
  permute(state, scratch);
  return squeezeState(state, scratch, rate, length);
}

function squeezeState(state, scratch, rate, length) {
  const output = new Uint8Array(length);
  const view = new DataView(output.buffer);
  for (let offset = 0; offset < length; offset += rate) {
    const count = Math.min(rate, length - offset);
    for (let i = 0; i < count; i += 4) {
      const lane = (i >>> 3) * 2;
      const shift = (i & 4) * 4;
      const word = scatter(state[lane] >>> shift) | (scatter(state[lane + 1] >>> shift) << 1);
      if (i + 4 <= count) view.setUint32(offset + i, word, true);
      else for (let j = 0; i + j < count; j++) output[offset + i + j] = word >>> (8 * j);
    }
    if (offset + count < length) permute(state, scratch);
  }
  return output;
}

export function spongeStream(rate, suffix, length) {
  if (![72,104,136,144,168].includes(rate) || ![4,6,31].includes(suffix)) throw new RangeError("Invalid sponge profile");
  checkXofLength(length);
  const state = new Int32Array(50), scratch = new Int32Array(50);
  const tail = new Uint8Array(rate), tailView = new DataView(tail.buffer);
  let used = 0;
  function absorb(view, offset) {
    absorbLanes(state, view, offset, rate);
    permute(state, scratch);
  }
  return {
    update(bytes) {
      let offset = 0;
      if (used) {
        offset = Math.min(rate - used, bytes.length);
        tail.set(bytes.subarray(0, offset), used);
        used += offset;
        if (used < rate) return;
        absorb(tailView, 0); used = 0;
      }
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (; offset + rate <= bytes.length; offset += rate) absorb(view, offset);
      tail.set(bytes.subarray(offset));
      used = bytes.length - offset;
    },
    finish() {
      tail.fill(0, used);
      tail[used] = suffix; tail[rate - 1] |= 128;
      absorb(tailView, 0);
      return squeezeState(state, scratch, rate, length);
    },
    clear() { state.fill(0); scratch.fill(0); tail.fill(0); },
  };
}

/**
 * SHA-3 hash algorithm.
 */
export class SHA3Algo extends Hasher {
  constructor(cfg) {
    /**
     * Configuration options.
     *
     * @property {number} outputLength
     *   The desired number of bits in the output hash.
     *   Only values permitted are: 224, 256, 384, 512.
     *   Default: 512
     */
    super({
      outputLength: 512,
      ...cfg,
    });
  }

  _doReset() {
    this._state = new Int32Array(50);
    this._scratch = new Int32Array(50);

    this.blockSize = (1600 - 2 * this.cfg.outputLength) / 32;
  }

  _doProcessByteBlocks(bytes, full) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, full);
    const state = this._state;
    for (let offset = 0; offset < full; offset += this.blockSize * 4) {
      absorbLanes(state, view, offset, this.blockSize * 4);
      permute(state, this._scratch);
    }
  }

  _doProcessBlock(M, offset) {
    // Shortcuts
    const state = this._state;
    for (let i = 0; i < this.blockSize; i += 2) {
      const low = swapEndian(M[offset + i]), high = swapEndian(M[offset + i + 1]);
      state[i] ^= gather(low) | (gather(high) << 16);
      state[i + 1] ^= gather(low >>> 1) | (gather(high >>> 1) << 16);
    }
    permute(state, this._scratch);
  }

  _doFinalize() {
    // Shortcuts
    const data = this._data;
    const dataWords = data.words;
    const nBitsLeft = data.sigBytes * 8;
    const blockSizeBits = this.blockSize * 32;

    // Add padding
    dataWords[nBitsLeft >>> 5] |= 0x1 << (24 - (nBitsLeft % 32));
    dataWords[((Math.ceil((nBitsLeft + 1) / blockSizeBits) * blockSizeBits) >>> 5) - 1] |= 0x80;
    data.sigBytes = dataWords.length * 4;

    // Hash final blocks
    this._process(false, false);

    // Shortcuts
    const state = this._state;
    const outputLengthBytes = this.cfg.outputLength / 8;
    const outputLengthLanes = outputLengthBytes / 8;

    // Squeeze
    const hashWords = [];
    for (let i = 0; i < outputLengthLanes; i += 1) {
      const even = state[2*i], odd = state[2*i + 1];
      hashWords.push(swapEndian(scatter(even) | (scatter(odd) << 1)));
      hashWords.push(swapEndian(scatter(even >>> 16) | (scatter(odd >>> 16) << 1)));
    }

    // Return final computed hash
    return new WordArray(hashWords, outputLengthBytes);
  }

  clone() {
    const clone = super.clone.call(this);

    clone._state = this._state.slice(0);
    clone._scratch = new Int32Array(50);

    return clone;
  }
}

/**
 * Shortcut function to the hasher's object interface.
 *
 * @param {WordArray|string} message The message to hash.
 *
 * @return {WordArray} The hash.
 *
 * @static
 *
 * @example
 *
 *     var hash = CryptoJS.SHA3('message');
 *     var hash = CryptoJS.SHA3(wordArray);
 */
export const SHA3 = Hasher._createHelper(SHA3Algo);

/**
 * Shortcut function to the HMAC's object interface.
 *
 * @param {WordArray|string} message The message to hash.
 * @param {WordArray|string} key The secret key.
 *
 * @return {WordArray} The HMAC.
 *
 * @static
 *
 * @example
 *
 *     var hmac = CryptoJS.HmacSHA3(message, key);
 */
export const HmacSHA3 = Hasher._createHmacHelper(SHA3Algo);
