import { hmacBytes } from "./hash.js";
import { byteView } from "./codecs.js";
import { kernelMac, runDigest } from "./extended-digests.js";

async function portableModule() {
  const { createDigestModule } = await import("../wasm/digests.generated.js");
  return createDigestModule();
}

export function deriveHkdf(create, ikm, salt, info, length) {
  return hkdf(create, byteView(ikm), byteView(salt), byteView(info), length);
}

async function hkdf(create, ikm, salt, info, length) {
  if (!Number.isInteger(length) || length < 0 || length > 255 * 32)
    throw new RangeError("Invalid HKDF length");
  const material = ikm.slice(),
    extractSalt = salt.slice(),
    context = info.slice();
  let module,
    prk,
    previous = new Uint8Array(0);
  try {
    module = await create();
    prk = kernelMac(module, 8, [material], extractSalt);
    const output = new Uint8Array(length);
    for (let offset = 0, i = 1; offset < length; offset += 32, i++) {
      const block = kernelMac(module, 8, [previous, context, Uint8Array.of(i)], prk);
      previous.fill(0);
      previous = block;
      output.set(block.subarray(0, Math.min(32, length - offset)), offset);
    }
    return output;
  } finally {
    material.fill(0);
    extractSalt.fill(0);
    previous.fill(0);
    if (prk) prk.fill(0);
    if (module) new Uint8Array(module.memory.buffer).fill(0);
  }
}

export async function derivePbkdf2(create, password, salt, options, macFactory = portableMac) {
  const { prf, iterations, length } = options || {};
  if (!["HMAC-SHA256", "HMAC-SHA384", "HMAC-SHA512"].includes(prf))
    throw new RangeError("Unsupported PBKDF2 PRF");
  if (
    !Number.isSafeInteger(iterations) ||
    iterations < 1 ||
    iterations > 0x7fffffff ||
    !Number.isSafeInteger(length) ||
    length < 1 ||
    length > 0xffffffff
  )
    throw new RangeError("Invalid PBKDF2 parameters");
  const saltBytes = byteView(salt).slice(),
    key = byteView(password).slice();
  if (prf !== "HMAC-SHA256") return widePbkdf2(macFactory, prf, key, saltBytes, iterations, length);
  let module,
    staging,
    normalized = key;
  try {
    module = await create();
    if (key.length > 64) normalized = runDigest(module, 8, [key]);
    const pointer = module.begin(8, 32);
    staging = new Uint8Array(module.memory.buffer, pointer, 64);
    staging.set(normalized);
    module.seed_prf(normalized.length);
    staging.fill(0);
    const output = new Uint8Array(length);
    const index = new DataView(new ArrayBuffer(4));
    let work = 0;
    for (let offset = 0, i = 1; offset < length; offset += 32, i++) {
      index.setUint32(0, i, false);
      const first = kernelMac(module, 8, [saltBytes, new Uint8Array(index.buffer)], normalized);
      staging.set(first);
      staging.set(first, 32);
      first.fill(0);
      work++;
      for (let left = iterations - 1; left > 0; ) {
        const rounds = Math.min(2048, left);
        module.fold_prf(rounds);
        left -= rounds;
        work += rounds;
        if (work >= 2048) {
          await new Promise((resolve) => setTimeout(resolve, 0));
          work = 0;
        }
      }
      output.set(staging.subarray(32, 32 + Math.min(32, length - offset)), offset);
      if (work >= 2048) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        work = 0;
      }
    }
    return output;
  } finally {
    if (module) {
      module.clear_ctx();
      module.clear_prf();
      new Uint8Array(module.memory.buffer).fill(0);
    }
    if (staging) staging.fill(0);
    normalized.fill(0);
    key.fill(0);
    saltBytes.fill(0);
  }
}

export async function hkdfSha256(ikm, salt, info, length) {
  return deriveHkdf(portableModule, ikm, salt, info, length);
}
export async function pbkdf2(password, salt, options) {
  return derivePbkdf2(portableModule, password, salt, options);
}

const portableMac = (name) => (message, key) => hmacBytes(message, key, name);

async function widePbkdf2(factory, prf, password, salt, iterations, length) {
  const size = prf === "HMAC-SHA384" ? 48 : 64;
  const output = new Uint8Array(length),
    initial = new Uint8Array(salt.length + 4);
  initial.set(salt);
  const counter = new DataView(initial.buffer);
  let u,
    total,
    work = 0;
  try {
    const mac = await factory(size === 48 ? "HmacSHA384" : "HmacSHA512");
    for (let i = 1, offset = 0; offset < length; i++, offset += size) {
      counter.setUint32(salt.length, i);
      u = await mac(initial, password);
      total = u.slice();
      for (let j = 1; j < iterations; j++) {
        const next = await mac(u, password);
        u.fill(0);
        u = next;
        for (let k = 0; k < size; k++) total[k] ^= u[k];
        if (++work % 2048 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
      }
      output.set(total.subarray(0, Math.min(size, length - offset)), offset);
      u.fill(0);
      total.fill(0);
      if (++work % 2048 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }
    return output;
  } finally {
    initial.fill(0);
    password.fill(0);
    salt.fill(0);
    u?.fill(0);
    total?.fill(0);
  }
}

export async function wideHkdf(factory, size, ikm, salt, info, length) {
  if (!Number.isInteger(length) || length < 0 || length > 255 * size)
    throw new RangeError("Invalid HKDF length");
  const material = byteView(ikm).slice(),
    extractSalt = byteView(salt).slice(),
    context = byteView(info).slice();
  let prk,
    previous = new Uint8Array(0),
    input;
  try {
    const mac = await factory(size === 48 ? "HmacSHA384" : "HmacSHA512");
    prk = await mac(material, extractSalt);
    const output = new Uint8Array(length);
    for (let i = 1, offset = 0; offset < length; i++, offset += size) {
      input = new Uint8Array(previous.length + context.length + 1);
      input.set(previous);
      input.set(context, previous.length);
      input[input.length - 1] = i;
      previous.fill(0);
      previous = await mac(input, prk);
      input.fill(0);
      output.set(previous.subarray(0, Math.min(size, length - offset)), offset);
    }
    return output;
  } finally {
    material.fill(0);
    extractSalt.fill(0);
    prk?.fill(0);
    previous.fill(0);
    input?.fill(0);
  }
}
export const hkdfSha384 = (...args) => wideHkdf(portableMac, 48, ...args);
export const hkdfSha512 = (...args) => wideHkdf(portableMac, 64, ...args);
