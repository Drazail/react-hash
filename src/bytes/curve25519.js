import { byteView } from "./codecs.js";
import { digestStream } from "./stream.js";
import { randomBytes } from "./random.js";

async function portable() {
  return (await import("../wasm/digests.generated.js")).createDigestModule();
}

function sized(input, n) {
  const bytes = byteView(input);
  if (bytes.length !== n) throw new RangeError("Expected " + n + " bytes");
  return bytes.slice();
}

function call(module, name, parts, offset, length) {
  const io = new Uint8Array(module.memory.buffer, module.curve_io(), 128);
  let pos = 0;
  for (const part of parts) {
    io.set(part, pos);
    pos += part.length;
  }
  const valid = module[name]();
  if (name === "x25519_op" && !valid) throw new Error("Invalid X25519 public key");
  if (name === "ed_check") return valid === 1;
  return io.slice(offset, offset + length);
}

const base = new Uint8Array(32);
base[0] = 9;
export function curveFunctions(create, stream = digestStream) {
  async function x25519(privateKey, publicKey) {
    const secret = sized(privateKey, 32);
    let module;
    try {
      const peer = sized(publicKey, 32);
      module = await create();
      return call(module, "x25519_op", [secret, peer], 64, 32);
    } finally {
      secret.fill(0);
      if (module) new Uint8Array(module.memory.buffer).fill(0);
    }
  }
  async function expand(seed) {
    const hash = await stream([seed], "SHA-512");
    hash[0] &= 248;
    hash[31] = (hash[31] & 63) | 64;
    return hash;
  }
  async function ed25519PublicKey(privateKey) {
    const seed = sized(privateKey, 32);
    let module, expanded;
    try {
      expanded = await expand(seed);
      module = await create();
      return call(module, "ed_base", [expanded.subarray(0, 32)], 32, 32);
    } finally {
      seed.fill(0);
      if (expanded) expanded.fill(0);
      if (module) new Uint8Array(module.memory.buffer).fill(0);
    }
  }
  async function ed25519Sign(privateKey, message) {
    const data = byteView(message).slice(),
      seed = sized(privateKey, 32);
    let module, expanded, nonce, wide;
    try {
      expanded = await expand(seed);
      module = await create();
      const a = expanded.subarray(0, 32);
      const pk = call(module, "ed_base", [a], 32, 32);
      wide = await stream([expanded.subarray(32), data], "SHA-512");
      nonce = call(module, "ed_reduce", [wide], 64, 32);
      wide.fill(0);
      const r = call(module, "ed_base", [nonce], 32, 32);
      wide = await stream([r, pk, data], "SHA-512");
      const k = call(module, "ed_reduce", [wide], 64, 32);
      const signature = new Uint8Array(64);
      signature.set(r);
      signature.set(call(module, "ed_response", [nonce, k, a], 96, 32), 32);
      return signature;
    } finally {
      data.fill(0);
      seed.fill(0);
      if (wide) wide.fill(0);
      if (nonce) nonce.fill(0);
      if (expanded) expanded.fill(0);
      if (module) new Uint8Array(module.memory.buffer).fill(0);
    }
  }
  async function ed25519Verify(publicKey, message, signature) {
    const pk = sized(publicKey, 32),
      sig = byteView(signature).slice(),
      data = byteView(message).slice();
    if (sig.length !== 64) return false;
    const wide = await stream([sig.subarray(0, 32), pk, data], "SHA-512");
    const module = await create();
    try {
      const k = call(module, "ed_reduce", [wide], 64, 32);
      return call(module, "ed_check", [pk, sig, k]);
    } finally {
      new Uint8Array(module.memory.buffer).fill(0);
    }
  }
  const x25519PublicKey = (secret) => x25519(secret, base);
  async function generateX25519KeyPair() {
    const privateKey = randomBytes(32);
    return { privateKey, publicKey: await x25519PublicKey(privateKey) };
  }
  async function generateEd25519KeyPair() {
    const privateKey = randomBytes(32);
    return { privateKey, publicKey: await ed25519PublicKey(privateKey) };
  }
  return {
    x25519,
    x25519PublicKey,
    generateX25519KeyPair,
    ed25519PublicKey,
    ed25519Sign,
    ed25519Verify,
    generateEd25519KeyPair,
  };
}
export const {
  x25519,
  x25519PublicKey,
  generateX25519KeyPair,
  ed25519PublicKey,
  ed25519Sign,
  ed25519Verify,
  generateEd25519KeyPair,
} = curveFunctions(portable);
