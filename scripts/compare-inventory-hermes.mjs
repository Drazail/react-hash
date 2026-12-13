// Standalone Hermes has no host entropy source. These cases use public fixtures.
import { digestBytes, xofBytes, argon2id, ed25519PublicKey, decodeBytes, encodeBytes } from "react-hash/core";
import { blake2s, blake2b } from "@noble/hashes/blake2.js";
import { blake3 } from "@noble/hashes/blake3.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { sha512_224, sha512_256 } from "@noble/hashes/sha2.js";
import { shake128, shake256 } from "@noble/hashes/sha3.js";

async function compare() {
  const bytes = new Uint8Array(4096),
    rows = [];
  for (const [name, peer] of [
    ["BLAKE2s", blake2s],
    ["BLAKE2b", blake2b],
    ["BLAKE3", blake3],
    ["RIPEMD-160", ripemd160],
    ["SHA-512/224", sha512_224],
    ["SHA-512/256", sha512_256],
    ["SHAKE128", shake128],
    ["SHAKE256", shake256],
  ]) {
    const xof = name.startsWith("SHAKE");
    const methods = [
      ["js", () => (xof ? xofBytes(bytes, name, 64) : digestBytes(bytes, name))],
      ["noble", () => (xof ? peer(bytes, { dkLen: 64 }) : peer(bytes))],
    ];
    const reference = encodeBytes(await methods[1][1](), "hex");
    if (encodeBytes(await methods[0][1](), "hex") !== reference) throw Error(name);
    const samples = { js: [], noble: [] };
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 2; i++) {
        const [label, fn] = methods[(i + r) % 2],
          start = Date.now();
        let count = 0;
        do {
          await fn();
          count++;
        } while (Date.now() - start < 25);
        samples[label].push((Date.now() - start) / count);
      }
    rows.push({ name: name + " 4096", samples });
  }
  const tag = await argon2id(new Uint8Array(32).fill(1), new Uint8Array(16).fill(2), {
    memoryKiB: 32,
    passes: 3,
    lanes: 4,
    secret: new Uint8Array(8).fill(3),
    associatedData: new Uint8Array(12).fill(4),
  });
  if (encodeBytes(tag, "hex") !== "0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659")
    throw Error("Argon2id");
  const pk = await ed25519PublicKey(
    decodeBytes("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60", "hex"),
  );
  if (encodeBytes(pk, "hex") !== "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
    throw Error("Ed25519");
  return { rows, version: "standalone Hermes 0.12", unit: "milliseconds per operation" };
}
compare().then(
  (r) => print(JSON.stringify(r)),
  (e) => print(JSON.stringify({ error: String(e.stack || e) })),
);
