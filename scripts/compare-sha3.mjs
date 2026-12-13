// Bundle with the browser conditions and pinned, external development fixtures.
import { digestBytes } from "react-hash/core";
import { digestBytes as optInDigest } from "react-hash/core/wasm";
import { createByteHasher } from "react-hash/dist/wasm-backend.mjs";
import { sha3_224, sha3_256, sha3_384, sha3_512 } from "@noble/hashes/sha3.js";
import { createSHA3 } from "hash-wasm";

const clock = typeof performance === "object" ? () => performance.now() : Date.now;

async function sample(run, bytes) {
  const start = clock();
  let count = 0;
  let elapsed;
  do {
    await run(bytes);
    count++;
    elapsed = clock() - start;
  } while (elapsed < 25);
  return elapsed * 1000 / count;
}

async function compare() {
  const rows = [];
  const initializationMs = {};
  for (const [bits, noble] of [[224, sha3_224], [256, sha3_256], [384, sha3_384], [512, sha3_512]]) {
    const name = "SHA3-" + bits;
    const methods = [["js", bytes => digestBytes(bytes, name)], ["noble", noble]];
    if (typeof WebAssembly === "object") {
      const start = clock();
      const reference = await createSHA3(bits);
      const referenceReady = clock();
      const wasm = await createByteHasher(name);
      initializationMs[name] = { hashWasm: referenceReady - start, wasm: clock() - referenceReady };
      methods.push(["wasm", wasm],
        ["hashWasm", bytes => reference.init().update(bytes).digest("binary")],
        ["optIn", bytes => optInDigest(bytes, name)]);
    }
    for (const size of [0, 32, 1024, 65536, 1048576]) {
      const bytes = new Uint8Array(size);
      for (let i = 0; i < size; i++) bytes[i] = i;
      const expected = noble(bytes);
      const samples = {};
      for (const [label, run] of methods) {
        const actual = await run(bytes);
        if (actual.length !== expected.length || actual.some((value, i) => value !== expected[i])) {
          throw new Error(name + " disagrees for " + label);
        }
        await sample(run, bytes);
        samples[label] = [];
      }
      for (let round = 0; round < 5; round++) {
        for (let i = 0; i < methods.length; i++) {
          const [label, run] = methods[(round + i) % methods.length];
          samples[label].push(await sample(run, bytes));
        }
      }
      rows.push({ name, size, microseconds: samples });
    }
  }
  return { rows, initializationMs };
}

compare().catch(error => ({ error: String(error.stack || error) })).then(result => {
  globalThis.completed = result;
  if (typeof document === "undefined" && typeof print === "function") print(JSON.stringify(result));
});
