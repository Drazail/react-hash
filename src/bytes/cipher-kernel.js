import { byteView } from "./codecs.js";
import { randomBytes } from "./random.js";

export async function portableCipher() {
  return (await import("../wasm/cipher.generated.js")).createCipherModule();
}
function execute(module, op, parts, length, args, sized = false) {
  const offset = parts.reduce((n, v) => n + v.length, 0),
    size = offset + length;
  if (size > 0x7ff00000 || !module.pq_reserve(size))
    throw new RangeError("Cipher operation exceeds memory limit");
  const io = new Uint8Array(module.memory.buffer, module.pq_io(), size);
  try {
    let pos = 0;
    for (const v of parts) {
      io.set(v, pos);
      pos += v.length;
    }
    const result = module[op](...args);
    if (result === 0) throw new Error(sized ? "AES key unwrap failed" : "AEAD authentication failed");
    return io.slice(offset, sized ? offset + result : size);
  } finally {
    io.fill(0);
    new Uint8Array(module.memory.buffer).fill(0, module.pq_stack_low(), module.pq_stack_high());
  }
}
export function cipherAead(module, operation, profile, key, nonce, data, aad) {
  const open = operation === "decrypt",
    aes = profile === "AES-256-GCM" || profile === "AES-128-GCM";
  if (
    key.length !== (profile === "AES-128-GCM" ? 16 : 32) ||
    nonce.length !== (profile === "XChaCha20-Poly1305" ? 24 : 12) ||
    (open && data.length < 16)
  )
    throw new RangeError("Invalid AEAD inputs");
  try {
    const args = [+open, aad.length, data.length];
    return execute(
      module,
      aes ? (key.length === 16 ? "aes128_gcm" : "aes_gcm") : "ch_transform",
      [key, nonce, aad, data],
      data.length + (open ? -16 : 16),
      aes ? args : [+(nonce.length === 24), ...args, 0],
    );
  } finally {
    new Uint8Array(module.memory.buffer).fill(0);
  }
}
const empty = new Uint8Array(0);
export function streamFunctions(create) {
  async function init(key, header, open) {
    const raw = byteView(key),
      iv = byteView(header).slice();
    if (raw.length !== 32 || iv.length !== 24) throw new RangeError("Invalid secretstream key or header");
    const secret = raw.slice();
    let module, state;
    try {
      module = await create();
      state = execute(module, "stream_init", [secret, iv], 44, []);
    } finally {
      secret.fill(0);
    }
    let closed = false,
      final = false;
    function close() {
      closed = true;
      state.fill(0);
    }
    function record(data, tag, aad) {
      if (closed) throw new Error("Secretstream is closed");
      if (!Number.isInteger(tag) || tag < 0 || tag > 3) throw new RangeError("Invalid secretstream tag");
      const input = byteView(data),
        ad = byteView(aad),
        length = input.length + (open ? -17 : 17);
      if (length < 0) throw new RangeError("Truncated secretstream record");
      let out;
      try {
        out = execute(module, "ch_transform", [state, ad, input], length + 45, [
          2,
          +open,
          ad.length,
          input.length,
          tag,
        ]);
        const type = out[length + 44];
        state.set(out.subarray(length, length + 44));
        const message = out.slice(0, length);
        if (type === 3) {
          final = true;
          close();
        }
        return open ? { message, tag: type } : message;
      } finally {
        if (out) out.fill(0);
      }
    }
    function finish() {
      close();
      if (!final) throw new Error("Missing authenticated final record");
    }
    return open
      ? { pull: (packet, aad = empty) => record(packet, 0, aad), finish, close }
      : { header: iv, push: (msg, tag = 0, aad = empty) => record(msg, tag, aad), finish, close };
  }
  return {
    createSecretStreamPush: (key) => init(key, randomBytes(24), false),
    createSecretStreamPull: (key, header) => init(key, header, true),
  };
}
export const { createSecretStreamPush, createSecretStreamPull } = streamFunctions(portableCipher);

export function wrapFunctions(create) {
  async function transform(open, profile, kek, input) {
    if (profile !== "AES-KW" && profile !== "AES-KWP") throw new RangeError("Unknown key wrap profile");
    const key = byteView(kek),
      bytes = byteView(input),
      n = bytes.length;
    const padded = profile === "AES-KWP";
    if (![16, 24, 32].includes(key.length)) throw new RangeError("Invalid AES wrapping key size");
    if (
      !n ||
      n > 0x3ffffff0 ||
      (open && (n % 8 || n < (padded ? 16 : 24))) ||
      (!open && !padded && (n < 16 || n % 8))
    )
      throw new RangeError("Invalid key wrap input length");
    const secret = key.slice(),
      material = bytes.slice();
    try {
      const size = open ? n - 8 : 8 * (Math.ceil(n / 8) + 1);
      return execute(
        await create(),
        "aes_wrap",
        [secret, material],
        size,
        [+open, +padded, secret.length, n],
        true,
      );
    } finally {
      secret.fill(0);
      material.fill(0);
    }
  }
  return {
    aesWrapKey: (profile, kek, key) => transform(false, profile, kek, key),
    aesUnwrapKey: (profile, kek, wrapped) => transform(true, profile, kek, wrapped),
  };
}
export const { aesWrapKey, aesUnwrapKey } = wrapFunctions(portableCipher);
