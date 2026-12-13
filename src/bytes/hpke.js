import { byteView } from "./codecs.js";
import { randomBytes } from "./random.js";
import { kernelMac } from "./extended-digests.js";
import { portableCipher, cipherAead } from "./cipher-kernel.js";
import { chachaAead } from "./chacha.js";
import { curveFunctions } from "./curve25519.js";
import { pqFunctions, portablePq } from "./pq.js";
import { sha3Bytes, shakeBytes } from "../Hash/lib/sha3.js";

const empty = new Uint8Array(0);
const ascii = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const label = ascii("HPKE-v1");
const wing = Uint8Array.of(92, 46, 47, 47, 94, 92);
function join(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
const suites = new Map([
  ["X25519-HKDF-SHA256-ChaCha20Poly1305", { kemId: 32, aeadId: 3, encSize: 32 }],
  ["X25519-HKDF-SHA256-AES-128-GCM", { kemId: 32, aeadId: 1, encSize: 32 }],
  ["P-256-HKDF-SHA256-AES-128-GCM", { kemId: 16, aeadId: 1, encSize: 65 }],
  ["MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05", { kemId: 25722, aeadId: 3, encSize: 1120 }],
]);
function profile(name) {
  const suite = suites.get(name);
  if (!suite) throw new RangeError("Unknown HPKE suite");
  return suite;
}
function exact(input, length) {
  const view = byteView(input);
  if (view.length !== length) throw new RangeError("Incorrect HPKE key length");
  return view.slice();
}
function session(open, enc, key, baseNonce, exporter, suiteId, create, transform) {
  const seq = new Uint8Array(12);
  let closed = false,
    pending = Promise.resolve();
  function close() {
    closed = true;
    key.fill(0);
    baseNonce.fill(0);
    exporter.fill(0);
  }
  async function message(input, aad = empty) {
    if (closed) throw new Error("HPKE context is closed");
    const data = byteView(input).slice(),
      associated = byteView(aad).slice();
    const run = pending.then(async () => {
      let secret, nonce;
      try {
        if (closed) throw new Error("HPKE context is closed");
        if (open && data.length < 16) throw new RangeError("Truncated HPKE ciphertext");
        if (seq.every((b) => b === 255)) {
          close();
          throw new RangeError("HPKE message limit reached");
        }
        secret = key.slice();
        nonce = baseNonce.map((b, i) => b ^ seq[i]);
        const result = await transform(open ? "decrypt" : "encrypt", secret, nonce, data, associated);
        for (let i = seq.length - 1; i >= 0; i--) {
          seq[i]++;
          if (seq[i] !== 0) break;
        }
        return result;
      } finally {
        data.fill(0);
        if (secret) secret.fill(0);
        if (nonce) nonce.fill(0);
      }
    });
    pending = run.then(
      () => {},
      () => {},
    );
    return run;
  }
  async function exportSecret(context, length) {
    if (closed) throw new Error("HPKE context is closed");
    if (!Number.isInteger(length) || length < 0 || length > 8160)
      throw new RangeError("Invalid HPKE export length");
    const info = join(Uint8Array.of(length >>> 8, length), label, suiteId, ascii("sec"), byteView(context));
    const secret = exporter.slice(),
      output = new Uint8Array(length);
    let previous = empty,
      module;
    try {
      module = await create();
      for (let i = 0; i < length; i += 32) {
        const next = kernelMac(module, 8, [previous, info, Uint8Array.of(i / 32 + 1)], secret);
        previous.fill(0);
        previous = next;
        output.set(next.subarray(0, Math.min(32, length - i)), i);
      }
      return output;
    } finally {
      secret.fill(0);
      previous.fill(0);
      if (module) new Uint8Array(module.memory.buffer).fill(0);
    }
  }
  return open ? { open: message, exportSecret, close } : { enc, seal: message, exportSecret, close };
}
export function hpkeFunctions(create, createPq, cipher, sponge, math) {
  const curves = curveFunctions(create),
    kem = pqFunctions(createPq, math);
  async function expand(seed) {
    const expanded = sponge ? await sponge("SHAKE256", seed, 96) : shakeBytes(seed, "SHAKE256", 96);
    let keys;
    try {
      keys = await kem.expandKemSeed(expanded.subarray(0, 64));
      const x = expanded.slice(64),
        pub = await curves.x25519PublicKey(x);
      return { pq: keys.privateKey, x, pub, publicKey: join(keys.publicKey, pub) };
    } catch (e) {
      if (keys) keys.privateKey.fill(0);
      throw e;
    } finally {
      expanded.fill(0);
    }
  }
  async function generateHpkeKeyPair(suite) {
    const { kemId } = profile(suite);
    if (kemId === 16) return kem.generateP256KeyPair();
    if (kemId === 32) return curves.generateX25519KeyPair();
    const privateKey = randomBytes(32),
      expanded = await expand(privateKey);
    expanded.pq.fill(0);
    expanded.x.fill(0);
    return { privateKey, publicKey: expanded.publicKey };
  }
  async function setup(open, suite, key, encapsulation, info = empty) {
    const { kemId: id, aeadId, encSize } = profile(suite);
    const hybrid = id === 25722,
      p256 = id === 16;
    const agree = p256 ? kem.p256Agree : curves.x25519;
    const publicKey = p256 ? kem.p256PublicKey : curves.x25519PublicKey;
    const generate = p256 ? kem.generateP256KeyPair : curves.generateX25519KeyPair;
    const context = byteView(info).slice();
    const received = open ? exact(encapsulation, encSize) : null;
    const recipient = exact(key, open ? 32 : hybrid ? 1216 : encSize);
    const secrets = [];
    const keep = (v) => (secrets.push(v), v);
    let module;
    try {
      module = await create();
      const mac = (key, ...parts) => keep(kernelMac(module, 8, parts, key));
      const code = Uint8Array.of(id >>> 8, id);
      const kemId = join(ascii("KEM"), code),
        suiteId = join(ascii("HPKE"), code, Uint8Array.of(0, 1, 0, aeadId));
      const extract = (domain, salt, name, ikm) => mac(salt, label, domain, ascii(name), ikm);
      const derive = (domain, prk, name, ctx, length) =>
        mac(prk, Uint8Array.of(0, length), label, domain, ascii(name), ctx, Uint8Array.of(1)).subarray(
          0,
          length,
        );
      let enc, shared, receiverX, encX, dh;
      let pqSecret;
      if (open) {
        enc = received;
        encX = hybrid ? enc.subarray(-32) : enc;
        if (hybrid) {
          const ex = await expand(recipient);
          keep(ex.x);
          keep(ex.pq);
          receiverX = ex.pub;
          pqSecret = keep(await kem.mlKem768Decapsulate(ex.pq, enc.subarray(0, 1088)));
          dh = keep(await curves.x25519(ex.x, encX));
        } else {
          receiverX = await publicKey(recipient);
          dh = keep(await agree(recipient, encX));
        }
      } else {
        receiverX = hybrid ? recipient.subarray(-32) : recipient;
        const ephemeral = await generate();
        keep(ephemeral.privateKey);
        encX = ephemeral.publicKey;
        dh = keep(await agree(ephemeral.privateKey, receiverX));
        if (hybrid) {
          const pq = await kem.mlKem768Encapsulate(recipient.subarray(0, 1184));
          pqSecret = keep(pq.sharedSecret);
          enc = join(pq.ciphertext, encX);
        } else enc = encX;
      }
      if (hybrid) {
        const input = keep(join(pqSecret, dh, encX, receiverX, wing));
        shared = keep(sponge ? await sponge("SHA3-256", input) : sha3Bytes(input, 256));
      } else
        shared = derive(
          kemId,
          extract(kemId, empty, "eae_prk", dh),
          "shared_secret",
          join(encX, receiverX),
          32,
        );
      const sc = join(
        Uint8Array.of(0),
        extract(suiteId, empty, "psk_id_hash", empty),
        extract(suiteId, empty, "info_hash", context),
      );
      const secret = extract(suiteId, shared, "secret", empty);
      const aeadKey = derive(suiteId, secret, "key", sc, aeadId === 1 ? 16 : 32),
        nonce = derive(suiteId, secret, "base_nonce", sc, 12);
      const exporter = derive(suiteId, secret, "exp", sc, 32);
      return session(
        open,
        enc,
        aeadKey.slice(),
        nonce.slice(),
        exporter.slice(),
        suiteId,
        create,
        (op, key, nonce, data, aad) => {
          const algorithm = aeadId === 1 ? "AES-128-GCM" : "ChaCha20-Poly1305";
          if (cipher) return cipher(op, algorithm, key, nonce, data, aad);
          if (aeadId === 3) return chachaAead(op, key, nonce, data, aad);
          return portableCipher().then((module) => cipherAead(module, op, algorithm, key, nonce, data, aad));
        },
      );
    } finally {
      for (const secret of secrets) secret.fill(0);
      recipient.fill(0);
      if (module) new Uint8Array(module.memory.buffer).fill(0);
    }
  }
  const setupHpkeSender = (suite, key, info) => setup(false, suite, key, null, info);
  const setupHpkeRecipient = (suite, key, enc, info) => setup(true, suite, key, enc, info);
  async function hpkeSeal(suite, key, message, info = empty, aad = empty) {
    const data = byteView(message).slice(),
      associated = byteView(aad).slice();
    let sender;
    try {
      sender = await setupHpkeSender(suite, key, info);
      return join(sender.enc, await sender.seal(data, associated));
    } finally {
      data.fill(0);
      sender?.close();
    }
  }
  async function hpkeOpen(suite, key, packet, info = empty, aad = empty) {
    const encSize = profile(suite).encSize,
      data = byteView(packet).slice(),
      associated = byteView(aad).slice();
    if (data.length < encSize + 16) throw new RangeError("Truncated HPKE ciphertext");
    const receiver = await setupHpkeRecipient(suite, key, data.subarray(0, encSize), info);
    try {
      return await receiver.open(data.subarray(encSize), associated);
    } finally {
      receiver.close();
    }
  }
  return { generateHpkeKeyPair, setupHpkeSender, setupHpkeRecipient, hpkeSeal, hpkeOpen };
}
async function portable() {
  return (await import("../wasm/digests.generated.js")).createDigestModule();
}
export const { generateHpkeKeyPair, setupHpkeSender, setupHpkeRecipient, hpkeSeal, hpkeOpen } = hpkeFunctions(
  portable,
  portablePq,
);
