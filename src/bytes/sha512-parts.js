import { SHA512Algo } from "../Hash/lib/sha512.js";
import WordArray from "../Hash/lib/core/WordArray.js";
import { wordBytes } from "./codecs.js";

export function sha512Parts(parts) {
  const hash = new SHA512Algo();
  try {
    for (const part of parts) {
      for (let offset = 0; offset < part.length; offset += 65536) {
        hash.update(new WordArray(part.subarray(offset, offset + 65536)));
      }
    }
    return wordBytes(hash.finalize());
  } finally {
    hash.reset();
  }
}
