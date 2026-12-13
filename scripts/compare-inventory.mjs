// Bundle using browser conditions and the isolated reference packages listed in the inventory report.
import * as js from "react-hash/core";
import * as wasm from "react-hash/core/wasm";
import { createByteHasher } from "react-hash/dist/wasm-backend.mjs";
import { blake2s, blake2b } from "@noble/hashes/blake2.js";
import { blake3 } from "@noble/hashes/blake3.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { sha512_224, sha512_256, sha256 } from "@noble/hashes/sha2.js";
import { shake128, shake256 } from "@noble/hashes/sha3.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { pbkdf2 } from "@noble/hashes/pbkdf2.js";
import { argon2id } from "@noble/hashes/argon2.js";
import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { p256 } from "@noble/curves/nist.js";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { slh_dsa_shake_128s } from "@noble/post-quantum/slh-dsa.js";
import { createBLAKE2b, createBLAKE2s, createBLAKE3, createRIPEMD160 } from "hash-wasm";

const now = () => performance.now();
function equal(a, b) {
  if (a.length !== b.length || a.some((v, i) => v !== b[i])) throw Error("Peer output mismatch");
}
async function compare() {
  const rows = [],
    data = Uint8Array.from({ length: 65537 }, (_, i) => i % 251),
    key = data.slice(0, 32);
  const engines = [
    ["js", js],
    ["wasm", wasm],
  ];
  async function row(name, methods, check = true) {
    if (check) {
      const expected = await methods[methods.length - 1][1]();
      for (const [, f] of methods) equal(await f(), expected);
    }
    const samples = {};
    for (let round = 0; round < 3; round++)
      for (let j = 0; j < methods.length; j++) {
        const [label, fn] = methods[(j + round) % methods.length];
        let n = 0;
        const start = now();
        do {
          await fn();
          n++;
        } while (now() - start < 12);
        (samples[label] ??= []).push((now() - start) / n);
      }
    rows.push({ name, samples });
  }
  for (const [name, fn, ref] of [
    ["BLAKE2b", blake2b, createBLAKE2b],
    ["BLAKE2s", blake2s, createBLAKE2s],
    ["BLAKE3", blake3, createBLAKE3],
    ["RIPEMD-160", ripemd160, createRIPEMD160],
    ["SHA-512/224", sha512_224],
    ["SHA-512/256", sha512_256],
    ["SHAKE128", shake128],
    ["SHAKE256", shake256],
  ]) {
    const force = await createByteHasher(name),
      peer = ref ? await ref() : null,
      xof = name.startsWith("SHAKE");
    for (const size of [32, 65536]) {
      const input = data.subarray(0, size);
      const methods = [
        ["js", () => (xof ? js.xofBytes(input, name, 64) : js.digestBytes(input, name))],
        ["wasm", () => force(input, xof ? 64 : undefined)],
      ];
      if (peer) methods.push(["hash-wasm", () => peer.init().update(input).digest("binary")]);
      methods.push(["noble", () => fn(input, { dkLen: xof ? 64 : undefined })]);
      if (!xof) methods[methods.length - 1][1] = () => fn(input);
      await row(name + " " + size, methods);
    }
  }
  const message = data.subarray(0, 64),
    salt = key.slice(0, 16);
  for (const [name, ours, theirs] of [
    ["HKDF 64", (a) => a.hkdfSha256(key, salt, message, 64), () => hkdf(sha256, key, salt, message, 64)],
    [
      "PBKDF2 1000",
      (a) => a.pbkdf2(key, salt, { prf: "HMAC-SHA256", iterations: 1000, length: 32 }),
      () => pbkdf2(sha256, key, salt, { c: 1000, dkLen: 32 }),
    ],
    [
      "Argon2id 1MiB",
      (a) => a.argon2id(key, salt, { memoryKiB: 1024, passes: 2, lanes: 1 }),
      () => argon2id(key, salt, { m: 1024, t: 2, p: 1, dkLen: 32 }),
    ],
    ["X25519 public", (a) => a.x25519PublicKey(key), () => x25519.getPublicKey(key)],
    ["Ed25519 sign", (a) => a.ed25519Sign(key, message), () => ed25519.sign(message, key)],
    ["P-256 public", (a) => a.p256PublicKey(key), () => p256.getPublicKey(key, false)],
  ])
    await row(name, [...engines.map(([s, a]) => [s, () => ours(a)]), ["noble", theirs]]);
  const kp = ml_kem768.keygen(),
    enc = ml_kem768.encapsulate(kp.publicKey);
  await row("ML-KEM-768 decapsulate", [
    ...engines.map(([s, a]) => [s, () => a.mlKem768Decapsulate(kp.secretKey, enc.cipherText)]),
    ["noble", () => ml_kem768.decapsulate(enc.cipherText, kp.secretKey)],
  ]);
  for (const [name, noble, verify] of [
    ["ML-DSA-65", ml_dsa65, "mlDsa65Verify"],
    ["SLH-DSA-SHAKE-128s", slh_dsa_shake_128s, "slhDsaShake128sVerify"],
  ]) {
    const keys = noble.keygen(),
      sig = noble.sign(message, keys.secretKey);
    const methods = [
      ...engines.map(([s, a]) => [s, () => a[verify](keys.publicKey, message, sig)]),
      ["noble", () => noble.verify(sig, message, keys.publicKey)],
    ];
    for (const [, f] of methods) if (!(await f())) throw Error(name + " verification failed");
    await row(name + " verify", methods, false);
  }
  return { rows, unit: "milliseconds per operation", samples: 3 };
}
compare().then(
  (r) => (globalThis.completed = r),
  (e) => (globalThis.completed = { error: String(e.stack || e) }),
);
