// Bundle for a browser or JS shell with esbuild. Resolve "baseline-core" to
// the previous package's core.js and @noble/hashes from an isolated fixture.
import * as baseline from "baseline-core";
import * as candidate from "react-hash/core";
import * as wasm from "react-hash/core/wasm";
import { decrypt } from "react-hash/aead";
import { decrypt as oldDecrypt } from "baseline-aead";
import { chacha20poly1305, xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { md5, sha1 } from "@noble/hashes/legacy.js";
import { sha224, sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { keccak_512 } from "@noble/hashes/sha3.js";
import { hmac } from "@noble/hashes/hmac.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

const hashes = { MD5: md5, "SHA-1": sha1, "SHA-224": sha224, "SHA-256": sha256,
  "SHA-384": sha384, "SHA-512": sha512, keccak: keccak_512 };
const clock = typeof performance !== "undefined" ? () => performance.now() : Date.now;
const median = values => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function measure(method, duration) {
  const start = clock();
  let count = 0;
  do { await method(); count++; } while (clock() - start < duration);
  return (clock() - start) * 1000 / count;
}

async function compare(algorithm, size, methods) {
  const entries = Object.entries(methods);
  const samples = entries.map(() => []);
  const first = {};
  let expected;
  for (const [name, run] of entries) {
    const start = clock();
    const output = await run();
    first[name] = (clock() - start) * 1000;
    const hex = typeof output === "string" ? output : Array.isArray(output) ? output.join(",") : bytesToHex(output);
    if (expected !== undefined && expected !== hex) throw Error(name + " disagrees on " + algorithm);
    expected = hex;
    await measure(run, 12);
  }
  for (let round = 0; round < 5; round++) {
    for (let i = 0; i < entries.length; i++) {
      const index = (round + i) % entries.length;
      samples[index].push(await measure(entries[index][1], 24));
    }
  }
  const us = {};
  entries.forEach(([name], i) => { us[name] = median(samples[i]); });
  return { algorithm, size, first, us };
}

async function main() {
  const rows = [];
  for (const size of [32, 65536]) {
    const message = "01234567".repeat(size / 8);
    const bytes = utf8ToBytes(message);
    const key = "sample key";
    for (const [algorithm, fn] of Object.entries(hashes)) {
      const methods = {
        baseline: () => baseline.JSHash(message, algorithm),
        candidate: () => candidate.JSHash(message, algorithm),
        noble: () => bytesToHex(fn(utf8ToBytes(message))),
      };
      if (size >= 65536 && typeof WebAssembly === "object" && ["SHA-512", "keccak"].includes(algorithm)) {
        methods.wasm = () => wasm.JSHash(message, algorithm);
      }
      rows.push(await compare(algorithm, size, methods));
      if (algorithm === "SHA-256" || algorithm === "SHA-512" || algorithm === "keccak") {
        rows.push(await compare(algorithm + " bytes", size, {
          baseline: () => baseline.digestBytes(bytes, algorithm),
          candidate: () => candidate.digestBytes(bytes, algorithm),
          noble: () => fn(bytes),
        }));
      }
      if (algorithm !== "keccak") {
        const mac = "Hmac" + algorithm.replace("-", "");
        rows.push(await compare(mac, size, {
          baseline: () => baseline.JSHmac(message, key, mac),
          candidate: () => candidate.JSHmac(message, key, mac),
          noble: () => bytesToHex(hmac(fn, utf8ToBytes(key), utf8ToBytes(message))),
        }));
      }
    }
    for (const [profile, cipher, prefix] of [
      ["ChaCha20-Poly1305", chacha20poly1305, 12],
      ["XChaCha20-Poly1305", xchacha20poly1305, 24],
    ]) {
      const syntheticKey = new Uint8Array(32);
      const nonce = new Uint8Array(prefix);
      nonce[0] = size === 32 ? 1 : 2;
      const sealed = cipher(syntheticKey, nonce).encrypt(bytes);
      const packet = new Uint8Array(prefix + sealed.length);
      packet.set(nonce);
      packet.set(sealed, prefix);
      rows.push(await compare(profile + " open", size, {
        baseline: () => oldDecrypt(profile, syntheticKey, packet),
        candidate: () => decrypt(profile, syntheticKey, packet),
        noble: () => cipher(syntheticKey, packet.subarray(0, prefix)).decrypt(packet.subarray(prefix)),
      }));
    }
  }
  const unicode = "é🌍".repeat(256);
  rows.push(await compare("SHA-256 Unicode", utf8ToBytes(unicode).length, {
    baseline: () => baseline.JSHash(unicode, "SHA-256"),
    candidate: () => candidate.JSHash(unicode, "SHA-256"),
    noble: () => bytesToHex(sha256(utf8ToBytes(unicode))),
  }));
  const messages = Array.from({length: 16}, (_, i) => String(i).padStart(32, "a"));
  rows.push(await compare("HmacSHA256 batch of 16", 32, {
    baseline: () => baseline.JSHmacBatch(messages, "key", "HmacSHA256"),
    candidate: () => candidate.JSHmacBatch(messages, "key", "HmacSHA256"),
    noble: () => {
      const seed = hmac.create(sha256, utf8ToBytes("key"));
      try { return messages.map(s => bytesToHex(seed.clone().update(utf8ToBytes(s)).digest())); }
      finally { seed.destroy(); }
    },
  }));
  return { rows };
}

main().then(result => {
  globalThis.completed = result;
  if (typeof document === "undefined" && typeof print === "function") print(JSON.stringify(result));
}, error => {
  globalThis.completed = { error: String(error.stack || error) };
  if (typeof document === "undefined" && typeof print === "function") print(JSON.stringify(globalThis.completed));
});
