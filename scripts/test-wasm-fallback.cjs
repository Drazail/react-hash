const assert = require("node:assert/strict");
const { test } = require("node:test");
const core = require("react-hash/core");
const api = require("react-hash/core/wasm");

test("concurrent cold calls fall back if Wasm is unavailable or blocked", { timeout: 5000 }, async () => {
  const wasm = globalThis.WebAssembly;
  const instantiate = wasm.instantiate;
  const message = "🌍".repeat(33000);
  const expected = await core.JSHash(message, "keccak");
  let attempts = 0;
  try {
    globalThis.WebAssembly = undefined;
    assert.equal(await api.JSHash(message, "keccak"), expected);
    globalThis.WebAssembly = wasm;
    wasm.instantiate = async () => { attempts++; throw new Error("Wasm blocked"); };
    assert.deepEqual(await Promise.all([
      api.JSHash(message, "keccak"), api.JSHash(message, "keccak")
    ]), [expected, expected]);
    assert.equal(attempts, 1);
    for (const bits of [224, 256, 384, 512]) {
      const algorithm = "SHA3-" + bits;
      const input = new Uint8Array(73729).fill(165);
      const expectedBytes = await core.digestBytes(input, algorithm);
      const pending = api.digestBytes(input, algorithm);
      input.fill(0);
      assert.deepEqual(await pending, expectedBytes);
    }
    assert.equal(await api.JSHash(message, "keccak"), expected);
    assert.equal(attempts, 5);
  } finally {
    globalThis.WebAssembly = wasm;
    wasm.instantiate = instantiate;
  }
});
