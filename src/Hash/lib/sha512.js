/* eslint linebreak-style: ["error", "windows"] */

import {
  Hasher, X64Word,
  X64WordArray,
} from './core/core.js';
import { sha512Rounds } from '../../../dist/rounds/sha512.js';

// Constants
const K = new Int32Array([
  0x428a2f98, 0xd728ae22,
  0x71374491, 0x23ef65cd,
  0xb5c0fbcf, 0xec4d3b2f,
  0xe9b5dba5, 0x8189dbbc,
  0x3956c25b, 0xf348b538,
  0x59f111f1, 0xb605d019,
  0x923f82a4, 0xaf194f9b,
  0xab1c5ed5, 0xda6d8118,
  0xd807aa98, 0xa3030242,
  0x12835b01, 0x45706fbe,
  0x243185be, 0x4ee4b28c,
  0x550c7dc3, 0xd5ffb4e2,
  0x72be5d74, 0xf27b896f,
  0x80deb1fe, 0x3b1696b1,
  0x9bdc06a7, 0x25c71235,
  0xc19bf174, 0xcf692694,
  0xe49b69c1, 0x9ef14ad2,
  0xefbe4786, 0x384f25e3,
  0x0fc19dc6, 0x8b8cd5b5,
  0x240ca1cc, 0x77ac9c65,
  0x2de92c6f, 0x592b0275,
  0x4a7484aa, 0x6ea6e483,
  0x5cb0a9dc, 0xbd41fbd4,
  0x76f988da, 0x831153b5,
  0x983e5152, 0xee66dfab,
  0xa831c66d, 0x2db43210,
  0xb00327c8, 0x98fb213f,
  0xbf597fc7, 0xbeef0ee4,
  0xc6e00bf3, 0x3da88fc2,
  0xd5a79147, 0x930aa725,
  0x06ca6351, 0xe003826f,
  0x14292967, 0x0a0e6e70,
  0x27b70a85, 0x46d22ffc,
  0x2e1b2138, 0x5c26c926,
  0x4d2c6dfc, 0x5ac42aed,
  0x53380d13, 0x9d95b3df,
  0x650a7354, 0x8baf63de,
  0x766a0abb, 0x3c77b2a8,
  0x81c2c92e, 0x47edaee6,
  0x92722c85, 0x1482353b,
  0xa2bfe8a1, 0x4cf10364,
  0xa81a664b, 0xbc423001,
  0xc24b8b70, 0xd0f89791,
  0xc76c51a3, 0x0654be30,
  0xd192e819, 0xd6ef5218,
  0xd6990624, 0x5565a910,
  0xf40e3585, 0x5771202a,
  0x106aa070, 0x32bbd1b8,
  0x19a4c116, 0xb8d2d0c8,
  0x1e376c08, 0x5141ab53,
  0x2748774c, 0xdf8eeb99,
  0x34b0bcb5, 0xe19b48a8,
  0x391c0cb3, 0xc5c95a63,
  0x4ed8aa4a, 0xe3418acb,
  0x5b9cca4f, 0x7763e373,
  0x682e6ff3, 0xd6b2b8a3,
  0x748f82ee, 0x5defb2fc,
  0x78a5636f, 0x43172f60,
  0x84c87814, 0xa1f0ab72,
  0x8cc70208, 0x1a6439ec,
  0x90befffa, 0x23631e28,
  0xa4506ceb, 0xde82bde9,
  0xbef9a3f7, 0xb2c67915,
  0xc67178f2, 0xe372532b,
  0xca273ece, 0xea26619c,
  0xd186b8c7, 0x21c0c207,
  0xeada7dd6, 0xcde0eb1e,
  0xf57d4f7f, 0xee6ed178,
  0x06f067aa, 0x72176fba,
  0x0a637dc5, 0xa2c898a6,
  0x113f9804, 0xbef90dae,
  0x1b710b35, 0x131c471b,
  0x28db77f5, 0x23047d84,
  0x32caab7b, 0x40c72493,
  0x3c9ebe0a, 0x15c9bebc,
  0x431d67c4, 0x9c100d4c,
  0x4cc5d4be, 0xcb3e42b6,
  0x597f299c, 0xfc657e2a,
  0x5fcb6fab, 0x3ad6faec,
  0x6c44198c, 0x4a475817,
]);

/**
 * SHA-512 hash algorithm.
 */
export class SHA512Algo extends Hasher {
  constructor() {
    super();

    this.blockSize = 1024 / 32;
  }

  _doReset() {
    this._hash = new X64WordArray([
      new X64Word(0x6a09e667, 0xf3bcc908),
      new X64Word(0xbb67ae85, 0x84caa73b),
      new X64Word(0x3c6ef372, 0xfe94f82b),
      new X64Word(0xa54ff53a, 0x5f1d36f1),
      new X64Word(0x510e527f, 0xade682d1),
      new X64Word(0x9b05688c, 0x2b3e6c1f),
      new X64Word(0x1f83d9ab, 0xfb41bd6b),
      new X64Word(0x5be0cd19, 0x137e2179),
    ]);
  }

  _getSchedule() {
    return this._schedule || (this._schedule = new Int32Array(160));
  }

  _doProcessBlock(M, offset) {
    const W = this._getSchedule();
    for (let i = 0; i < 32; i++) W[i] = M[offset + i];
    this._compressSchedule(W);
  }

  _compressSchedule(W) {
    const H = this._hash.words;
    for (let j = 32; j < 160; j += 2) {
      const xh = W[j - 30], xl = W[j - 29];
      const yh = W[j - 4], yl = W[j - 3];
      const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
      const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
      const s1h = ((yh >>> 19) | (yl << 13)) ^ ((yh << 3) | (yl >>> 29)) ^ (yh >>> 6);
      const s1l = ((yl >>> 19) | (yh << 13)) ^ ((yl << 3) | (yh >>> 29)) ^ ((yl >>> 6) | (yh << 26));
      // Four unsigned low halves sum exactly in a Number. Extract their carry once.
      const low = (s0l >>> 0) + (s1l >>> 0) + (W[j - 13] >>> 0) + (W[j - 31] >>> 0);
      W[j] = s0h + s1h + W[j - 14] + W[j - 32] + ((low / 0x100000000) | 0);
      W[j + 1] = low;
    }
    sha512Rounds(H, W, K);
  }

  _doFinalize() {
    // Shortcuts
    const data = this._data;
    const dataWords = data.words;

    const nBitsTotal = this._nDataBytes * 8;
    const nBitsLeft = data.sigBytes * 8;

    // Add padding
    dataWords[nBitsLeft >>> 5] |= 0x80 << (24 - (nBitsLeft % 32));
    dataWords[(((nBitsLeft + 128) >>> 10) << 5) + 30] = Math.floor(nBitsTotal / 0x100000000);
    dataWords[(((nBitsLeft + 128) >>> 10) << 5) + 31] = nBitsTotal;
    data.sigBytes = dataWords.length * 4;

    // Hash final blocks
    this._process(false, false);

    // Convert hash to 32-bit word array before returning
    const hash = this._hash.toX32();

    // Return final computed hash
    return hash;
  }

  clone() {
    const clone = super.clone.call(this);
    clone._hash = this._hash.clone();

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
 *     var hash = CryptoJS.SHA512('message');
 *     var hash = CryptoJS.SHA512(wordArray);
 */
export const SHA512 = Hasher._createHelper(SHA512Algo);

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
 *     var hmac = CryptoJS.HmacSHA512(message, key);
 */
export const HmacSHA512 = Hasher._createHmacHelper(SHA512Algo);
