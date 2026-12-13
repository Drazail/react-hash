import { spongeStream, sha3Bytes } from "../Hash/lib/sha3.js";
import { checkXofLength } from "../Hash/sha3-profiles.js";
import { byteView } from "./codecs.js";

export function fipsMacBits(name) {
  return name === "HMAC-SHA3-256" ? 256 : name === "HMAC-SHA3-512" ? 512 : 0;
}
export function sha3Mac(message, key, bits) {
  const rate = 200 - bits / 4,
    pad = new Uint8Array(rate);
  const inner = spongeStream(rate, 6, bits / 8),
    outer = spongeStream(rate, 6, bits / 8);
  let digest;
  try {
    if (key.length > rate) {
      digest = sha3Bytes(key, bits);
      pad.set(digest);
      digest.fill(0);
    } else pad.set(key);
    for (let i = 0; i < rate; i++) pad[i] ^= 0x36;
    inner.update(pad);
    inner.update(message);
    digest = inner.finish();
    for (let i = 0; i < rate; i++) pad[i] ^= 0x36 ^ 0x5c;
    outer.update(pad);
    outer.update(digest);
    return outer.finish();
  } finally {
    inner.clear();
    outer.clear();
    pad.fill(0);
    digest?.fill(0);
  }
}

// SP 800-185 encodes integers in the shortest big-endian byte string.
function integer(n, right = false) {
  const bytes = [];
  do {
    bytes.unshift(n % 256);
    n = Math.floor(n / 256);
  } while (n);
  if (right) bytes.push(bytes.length);
  else bytes.unshift(bytes.length);
  return Uint8Array.from(bytes);
}
function bytepad(rate, strings) {
  const parts = [integer(rate)];
  for (const value of strings) parts.push(integer(value.length * 8), value);
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  parts.push(new Uint8Array((rate - (size % rate)) % rate));
  return parts;
}
const empty = new Uint8Array(0),
  kmacName = Uint8Array.of(75, 77, 65, 67);
export function customSpongeFunctions(create) {
  async function compute(bits, message, length, name, custom, key) {
    checkXofLength(length);
    const rate = bits === 128 ? 168 : 136;
    const functionName = byteView(name).slice(),
      customization = byteView(custom).slice();
    const input = byteView(message).slice(),
      secret = key === undefined ? null : byteView(key).slice();
    let state;
    try {
      const customized = functionName.length || customization.length;
      state = await create(rate, customized ? 4 : 31, length);
      if (customized) for (const part of bytepad(rate, [functionName, customization])) state.update(part);
      if (secret) for (const part of bytepad(rate, [secret])) state.update(part);
      state.update(input);
      if (secret) state.update(integer(length * 8, true));
      return state.finish();
    } finally {
      input.fill(0);
      secret?.fill(0);
      state?.clear();
    }
  }
  return {
    cshake128: (msg, length, name = empty, custom = empty) => compute(128, msg, length, name, custom),
    cshake256: (msg, length, name = empty, custom = empty) => compute(256, msg, length, name, custom),
    kmac128: (key, msg, length, custom = empty) => compute(128, msg, length, kmacName, custom, byteView(key)),
    kmac256: (key, msg, length, custom = empty) => compute(256, msg, length, kmacName, custom, byteView(key)),
  };
}
export const { cshake128, cshake256, kmac128, kmac256 } = customSpongeFunctions(spongeStream);
