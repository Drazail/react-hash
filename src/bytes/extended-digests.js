import { byteView } from "./codecs.js";
import { digestLength, runDigest, kernelMac } from "./digest-kernel.js";
export * from "./digest-kernel.js";

const instances = new Map();
const factories = [
  null,
  () => import("../wasm/ripemd160.generated.js"),
  () => import("../wasm/blake2s.generated.js"),
  () => import("../wasm/blake2b.generated.js"),
  () => import("../wasm/blake3.generated.js"),
];

export async function createExtendedDigest(id) {
  const { create } = await factories[id]();
  return create();
}

async function loadPortable(id) {
  const { create } = await factories[id]();
  if (!instances.has(id)) instances.set(id, create());
  return instances.get(id);
}
export async function extendedDigest(input, id, length) {
  const size = digestLength(id, length);
  const view = byteView(input);
  const portable = instances.get(id);
  if (portable) return runDigest(portable, id, [view], size);
  const snapshot = view.slice();
  return runDigest(await loadPortable(id), id, [snapshot], size);
}
export async function portableRipemdMac(input, key) {
  const bytes = byteView(input),
    secret = byteView(key);
  const portable = instances.get(1);
  if (portable) return kernelMac(portable, 1, [bytes], secret);
  const message = bytes.slice(),
    ownedKey = secret.slice();
  try {
    return kernelMac(await loadPortable(1), 1, [message], ownedKey);
  } finally {
    ownedKey.fill(0);
  }
}
