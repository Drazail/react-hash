import { X64Word, X64WordArray } from "./core/core.js";
import { SHA512Algo } from "./sha512.js";

// FIPS 180-4 sections 5.3.6.1 and 5.3.6.2 specify independent IVs.
export class SHA512_224Algo extends SHA512Algo {
  _doReset() {
    this._hash = new X64WordArray([
      new X64Word(0x8c3d37c8, 0x19544da2),
      new X64Word(0x73e19966, 0x89dcd4d6),
      new X64Word(0x1dfab7ae, 0x32ff9c82),
      new X64Word(0x679dd514, 0x582f9fcf),
      new X64Word(0x0f6d2b69, 0x7bd44da8),
      new X64Word(0x77e36f73, 0x04c48942),
      new X64Word(0x3f9d85a8, 0x6a1d36c8),
      new X64Word(0x1112e6ad, 0x91d692a1),
    ]);
  }

  _doFinalize() {
    const result = super._doFinalize();
    result.sigBytes = 28;
    return result;
  }
}

export class SHA512_256Algo extends SHA512Algo {
  _doReset() {
    this._hash = new X64WordArray([
      new X64Word(0x22312194, 0xfc2bf72c),
      new X64Word(0x9f555fa3, 0xc84c64c2),
      new X64Word(0x2393b86b, 0x6f53b151),
      new X64Word(0x96387719, 0x5940eabd),
      new X64Word(0x96283ee2, 0xa88effe3),
      new X64Word(0xbe5e1e25, 0x53863992),
      new X64Word(0x2b0199fc, 0x2c85b8aa),
      new X64Word(0x0eb72ddc, 0x81c52ca2),
    ]);
  }

  _doFinalize() {
    const result = super._doFinalize();
    result.sigBytes = 32;
    return result;
  }
}
