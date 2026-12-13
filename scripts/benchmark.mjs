import { JSHash, JSHmac, JSHmacBatch } from "react-hash/core";
import { JSHash as wasmHash } from "react-hash/core/wasm";
import { createHash, createHmac } from "node:crypto";

const key = "sample key 🔑";
const results = [];

async function sample(run) {
  const start = performance.now();
  let calls = 0;
  let elapsed;
  do {
    await run();
    calls++;
    elapsed = performance.now() - start;
  } while (elapsed < 50);
  return 1000 * elapsed / calls;
}

async function compare(workload, methods) {
  const entries = Object.entries(methods);
  const expected = JSON.stringify(await entries[0][1]());
  const samples = new Map();
  for (const [name, run] of entries) {
    if (JSON.stringify(await run()) !== expected) throw new Error(workload + " mismatch for " + name);
    await sample(run);
    samples.set(name, []);
  }
  for (let round = 0; round < 5; round++) {
    for (let i = 0; i < entries.length; i++) {
      const [name, run] = entries[(i + round) % entries.length];
      samples.get(name).push(await sample(run));
    }
  }
  for (const [method, values] of samples) {
    results.push({ workload, method, "median µs/call": Number(values.sort((a, b) => a - b)[2].toFixed(2)) });
  }
}

async function main() {
  for (const size of [32, 65536, 1048576]) {
    const message = "01234567".repeat(size / 8);
    for (const name of ["SHA-512", "keccak"]) {
      const methods = {
        core: () => JSHash(message, name),
        optional: () => wasmHash(message, name),
      };
      if (name === "SHA-512") methods.node = () => createHash("sha512").update(message).digest("hex");
      await compare(name + " / " + size + " B", methods);
    }
    for (const [name, hash] of [["HmacMD5", "md5"], ["HmacSHA1", "sha1"]]) {
      await compare(name + " / " + size + " B", {
        core: () => JSHmac(message, key, name),
        node: () => createHmac(hash, key).update(message).digest("hex"),
      });
    }
  }
  const messages = Array.from({ length: 16 }, (_, i) => String(i).padStart(32, "a"));
  await compare("HmacSHA256 / 16 × 32 B", {
    batch: () => JSHmacBatch(messages, key, "HmacSHA256"),
    singles: () => Promise.all(messages.map(s => JSHmac(s, key, "HmacSHA256"))),
    node: () => messages.map(s => createHmac("sha256", key).update(s).digest("hex")),
  });
  console.table(results);
}

await main();
