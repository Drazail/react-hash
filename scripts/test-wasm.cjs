const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { test } = require("node:test");
const core = require("react-hash/core");

// FIPS 202 empty-message examples, in output-size order.
// https://csrc.nist.gov/projects/cryptographic-standards-and-guidelines/example-values
const emptySha3 = {
  224: "6b4e03423667dbb73b6e15454f0eb1abd4597f9a1b078e3f5b5a6bc7",
  256: "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a",
  384: "0c63a75b845e4f7d01107d852e4c2485c51a50aaaa94fc61995e71bbee983a2ac3713831264adb47fb6bd1e058d5f004",
  512: "a69f73cca23a9ac5c8b567dc185a756e97c982164fe25859e0d1dcc1475c80a615b2123af1f5f94c11e3e9402c3ac558f500199d95b6d3e301758586281dcd26",
};

// Same NIST example collection, 1600-bit message (200 copies of 0xa3).
const multiBlockSha3 = {
  224: "9376816aba503f72f96ce7eb65ac095deee3be4bf9bbc2a1cb7e11e0",
  256: "79f38adec5c20307a98ef76e8324afbfd46cfd81b22e3973c65fa1bd9de31787",
  384: "1881de2ca7e41ef95dc4732b8f5f002b189cc1e42b74168ed1732649ce1dbcdd76197a31fd55ee989f2d7050dd473e8f",
  512: "e76dfad22084a8b1467fcf2ffa58361bec7628edf5f3fdc0e4805dc48caeeca81b7c13c30adf52a3659584739a2df46be589c51ca1a4a8416df6545a1ce8ba00",
};

for (const bits of [224, 256, 384, 512]) {
  test(`SHA3-${bits} portable, Wasm and public entry points`, async () => {
    const name = `SHA3-${bits}`;
    const api = await import("react-hash/core/wasm");
    const { createByteHasher } = await import("../dist/wasm-backend.mjs");
    const wasmDigest = await createByteHasher(name);
    assert.equal(core.CONSTANTS.HashAlgorithms[`sha3_${bits}`], name);
    assert.equal(await core.JSHash("", name), emptySha3[bits]);
    assert.equal(Buffer.from(wasmDigest(new Uint8Array())).toString("hex"), emptySha3[bits]);
    const multiBlock = new Uint8Array(200).fill(0xa3);
    assert.equal(Buffer.from(await core.digestBytes(multiBlock, name)).toString("hex"), multiBlockSha3[bits]);
    assert.equal(Buffer.from(wasmDigest(multiBlock)).toString("hex"), multiBlockSha3[bits]);
    const rate = 200 - bits / 4;
    const transfer = 73728 - 73728 % rate;
    for (const n of [1, rate-1, rate, rate+1, 2*rate-1, transfer-1, transfer, transfer+1, 3*transfer+5]) {
      const storage = Uint8Array.from({ length: n+2 }, (_, i) => (i*193) >>> 3);
      const bytes = storage.subarray(1, n+1);
      const expected = createHash(name.toLowerCase()).update(bytes).digest();
      assert.deepEqual(Buffer.from(wasmDigest(bytes)), expected);
      const view = new DataView(storage.buffer, 1, n);
      const js = core.digestBytes(view, name);
      const accelerated = api.digestBytes(view, name);
      storage.fill(0);
      assert.deepEqual(Buffer.from(await js), expected);
      assert.deepEqual(Buffer.from(await accelerated), expected);
    }
    const message = "🌍é水".repeat(22000);
    const expected = createHash(name.toLowerCase()).update(message).digest("hex");
    assert.equal(await api.JSHash(message, name), expected);
    assert.equal(await core.JSHash(message, name), expected);
    await assert.rejects(api.JSHash(message + "\ud800", name), URIError);
    await assert.rejects(api.digestBytes("abc", name), TypeError);
  });
}

test("C rejects invalid sponge rates, partial blocks and oversized transfers", async () => {
  const { readFileSync } = require("node:fs");
  const { instance } = await WebAssembly.instantiate(readFileSync("src/wasm/hash.wasm"));
  const { absorb } = instance.exports;
  absorb(1, 72);
  for (const [rate, length] of [[2, 2], [200, 200], [136, 135], [72, 73728 + 72], [144, -1]]) {
    assert.throws(() => absorb(rate, length), WebAssembly.RuntimeError);
  }
});

test("the original Wasm adapter accepts a boolean and returns hex for text", async () => {
  const { createHasher } = await import("../dist/wasm-backend.mjs");
  for (const [flag, algorithm] of [[false, "SHA-512"], [true, "keccak"]]) {
    const digest = await createHasher(flag);
    assert.equal(digest("abc"), await core.JSHash("abc", algorithm));
  }
});

test("the adapter clears reusable buffers after success and failure", async () => {
  const instantiate = WebAssembly.instantiate;
  let memory, input, output, native, fail = false;
  try {
    WebAssembly.instantiate = async (...args) => {
      const instance = await instantiate(...args);
      native = instance.exports;
      memory = new Uint8Array(native.memory.buffer);
      input = native.reset(1);
      output = native.digest(1);
      return { exports: { ...native, absorb(rate, length) {
        native.absorb(rate, length);
        if (fail) throw new Error("injected failure after absorb");
      } } };
    };
    const { createByteHasher } = await import("../dist/wasm-backend.mjs");
    const hash = await createByteHasher("SHA3-256");
    const bytes = new Uint8Array(150000).fill(0xb7);
    for (const injectFailure of [false, true]) {
      fail = injectFailure;
      if (fail) assert.throws(() => hash(bytes), /injected failure/);
      else assert.deepEqual(Buffer.from(hash(bytes)), createHash("sha3-256").update(bytes).digest());
      assert.ok(memory.subarray(input, input + 73728).every(byte => byte === 0));
      assert.ok(memory.subarray(output, output + 64).every(byte => byte === 0));
      native.digest(1);
      assert.ok(memory.subarray(output, output + 64).every(byte => byte === 0));
    }
  } finally {
    WebAssembly.instantiate = instantiate;
  }
});

test("the optional entry loads lazily and preserves the core contract", async () => {
  const instantiate = WebAssembly.instantiate;
  let instances = 0;
  WebAssembly.instantiate = (module, ...args) => {
    // Node can instantiate its own Wasm modules while loading ESM.
    if (module instanceof WebAssembly.Module &&
        WebAssembly.Module.exports(module).some(entry => entry.name === "absorb")) {
      instances++;
    }
    return instantiate(module, ...args);
  };
  try {
    const esm = await import("react-hash/core/wasm");
    const cjs = require("react-hash/core/wasm");
    for (const api of [esm, cjs]) {
      assert.deepEqual(Object.keys(api).filter(name => name !== "default" && name !== "module.exports").sort(), Object.keys(core).sort());
      for (const name of ["JSHmac", "JSHmacBatch", "CONSTANTS", "encodeBytes", "decodeBytes", "randomBytes", "verifyHmac"]) {
        assert.equal(api[name], core[name]);
      }
      for (const [message, algo] of [["a".repeat(65535), "SHA-512"], ["b".repeat(65536), "SHA-256"]]) {
        assert.equal(await api.JSHash(message, algo), await core.JSHash(message, algo));
      }
      await assert.rejects(api.JSHash("a".repeat(65536) + "\ud800", "keccak"), URIError);
      await assert.rejects(api.JSHash("a".repeat(65536), "SHA3-513"), /algorithm is not suported/);
    }
    assert.equal(instances, 0);

    const inputs = ["a".repeat(65536), "水🌍\0".repeat(20000)];
    await Promise.all([esm, cjs].flatMap(api => inputs.flatMap(message =>
      ["SHA-512", "keccak"].map(async algo => {
        const expected = algo === "SHA-512"
          ? createHash("sha512").update(message).digest("hex")
          : await core.JSHash(message, algo);
        assert.equal(await api.JSHash(message, algo), expected);
      })
    )));
    // One initialized backend per algorithm and entry format, including concurrent first calls.
    assert.ok(instances >= 2 && instances <= 4);
    for (const bits of [224, 256, 384, 512]) {
      const algorithm = "SHA3-" + bits;
      const before = instances;
      await cjs.digestBytes(new Uint8Array(65535), algorithm);
      assert.equal(instances, before);
      await cjs.digestBytes(new Uint8Array(65536), algorithm);
      assert.equal(instances, before + 1);
    }
    for (const n of [73727, 73728, 73729, 73728 + 111, 73728 + 112, 73728 + 127]) {
      const text = "x".repeat(n);
      assert.equal(await esm.JSHash(text, "SHA-512"), createHash("sha512").update(text).digest("hex"));
      assert.equal(await esm.JSHash(text, "keccak"), await core.JSHash(text, "keccak"));
    }
  } finally {
    WebAssembly.instantiate = instantiate;
  }
});
