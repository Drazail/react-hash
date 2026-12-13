import { byteView } from "./codecs.js";
import { shakeBytes } from "../Hash/lib/sha3.js";
import { create } from "../wasm/blake3.generated.js";
import { runDigest } from "./digest-kernel.js";
let instance;

export async function xofBytes(message, algorithm, outputLength) {
  if (algorithm === "BLAKE3") {
    if (outputLength === undefined) throw new RangeError("Specify the output length in bytes");
    return runDigest(instance ||= create(), 4, [byteView(message)], outputLength);
  }
  return shakeBytes(byteView(message), algorithm, outputLength);
}
