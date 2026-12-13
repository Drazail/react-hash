import Hash from "../Hash/lib/index.js";
import { SHA512_224Algo, SHA512_256Algo } from "../Hash/lib/sha512t.js";
import { spongeStream } from "../Hash/lib/sha3.js";
import { sha3Bits, shakeRate, checkXofLength } from "../Hash/sha3-profiles.js";
import { beginDigest, digestLength, extendedId, kernelId } from "./extended-digests.js";
import { byteView, wordBytes } from "./codecs.js";

const classes = new Map([
  ["MD5", Hash.algo.MD5],
  ["SHA-1", Hash.algo.SHA1],
  ["SHA-224", Hash.algo.SHA224],
  ["SHA-256", Hash.algo.SHA256],
  ["SHA-384", Hash.algo.SHA384],
  ["SHA-512", Hash.algo.SHA512],
  ["SHA-512/224", SHA512_224Algo],
  ["SHA-512/256", SHA512_256Algo],
  ["keccak", Hash.algo.SHA3],
  ["SHA3", Hash.algo.SHA3],
]);

async function stateFor(algorithm, outputLength, factory) {
  const id = factory ? kernelId(algorithm) : extendedId(algorithm);
  if (id) {
    const length = digestLength(id, outputLength);
    const module = factory
      ? await factory()
      : (await import("../wasm/digests.generated.js")).createDigestModule();
    return beginDigest(module, id, length);
  }
  if (algorithm === "SHAKE128" || algorithm === "SHAKE256") {
    checkXofLength(outputLength);
    return spongeStream(shakeRate(algorithm), 31, outputLength);
  }
  if (outputLength !== undefined) throw new RangeError("This digest has a fixed output length");
  const bits = sha3Bits(algorithm);
  if (bits) return spongeStream(200 - bits / 4, 6, bits / 8);
  const Class = classes.get(algorithm);
  if (!Class) throw new RangeError("Unknown digest");
  const hasher = new Class();
  return {
    update(bytes) {
      for (let i = 0; i < bytes.length; i += 65536)
        hasher.update(new Hash.lib.WordArray(bytes.subarray(i, i + 65536)));
    },
    finish() {
      return wordBytes(hasher.finalize());
    },
    clear() {
      hasher.reset();
    },
  };
}

function aborted(signal) {
  if (signal?.aborted) throw signal.reason || new Error("Digest cancelled");
}

export async function streamWith(factory, chunks, algorithm, { outputLength, signal } = {}, wideState) {
  aborted(signal);
  const state =
    (await wideState?.(algorithm, outputLength)) || (await stateFor(algorithm, outputLength, factory));
  let iterator,
    done = false,
    listener;
  try {
    aborted(signal);
    iterator = chunks[Symbol.asyncIterator]?.() || chunks[Symbol.iterator]();
    while (true) {
      aborted(signal);
      const pending = iterator.next();
      let item;
      if (!signal || !pending || typeof pending.then !== "function") item = await pending;
      else {
        const stop = new Promise((_, reject) => {
          listener = () => reject(signal.reason || new Error("Digest cancelled"));
          signal.addEventListener("abort", listener, { once: true });
          if (signal.aborted) listener();
        });
        try {
          item = await Promise.race([pending, stop]);
        } finally {
          signal.removeEventListener("abort", listener);
        }
      }
      aborted(signal);
      if (item.done) {
        done = true;
        return state.finish();
      }
      state.update(byteView(item.value));
    }
  } finally {
    state.clear();
    if (iterator && !done && iterator.return) {
      const closing = iterator.return();
      if (signal?.aborted) Promise.resolve(closing).catch(() => {});
      else await closing;
    }
  }
}

export function digestStream(chunks, algorithm, options) {
  return streamWith(undefined, chunks, algorithm, options);
}
