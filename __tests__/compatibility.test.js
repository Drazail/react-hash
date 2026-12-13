import { createHash, createHmac } from "node:crypto";
import manifest from "react-hash/package.json";
import { TextEncoder } from "node:util";
import * as root from "react-hash";
import * as core from "react-hash/core";
import legacy from "../src/Hash/lib/index.js";

const algorithms = [
  ["MD5", "md5", "HmacMD5"],
  ["SHA-1", "sha1", "HmacSHA1"],
  ["SHA-224", "sha224", "HmacSHA224"],
  ["SHA-256", "sha256", "HmacSHA256"],
  ["SHA-384", "sha384", "HmacSHA384"],
  ["SHA-512", "sha512", "HmacSHA512"],
];

const unicode = "R\u00e9sum\u00e9 \ud83e\uddea\x00\u65e5\u672c\u8a9e";
const messages = [
  ...[0, 1, 3, 4, 5, 55, 56, 63, 64, 65, 111, 112, 127, 128, 129]
    .map(size => "a".repeat(size)),
  unicode,
  "a".repeat(64) + unicode,
];
const keys = ["", "secret", unicode, unicode.repeat(16)];

const keccakVectors = [
  ["", "0eab42de4c3ceb9235fc91acffe746b29c29a8c366b7c60e4e67c466f36a4304c00fa9caf9d87976ba469bcbe06713b435f091ef2769fb160cdab33d3670680e"],
  ["a".repeat(71), "a57dce7da8ec781665705f3d69310beaaa5b0cae0c9c34c9b1c5b7238bbd2ce385bbe2f37694d2b8e9a55eb889eecb80d74ff4f9086067b47fd3f43c16c0b506"],
  ["a".repeat(72), "4cb1cecbc96415025c7a9d6fb89f82a8482773fd9664c378691a05323ff4700fa3e60414e6064814f98b36a61a87f62dffa7c56a2371355868dd37b8a654cf50"],
  ["a".repeat(73), "2bc203eacdc544533b7e9da9c12f502e2e585716b1fa9cf8063df348f4bf20eeb3deca3383db498dd3055fbe02dda8176087f2deb439774680822dabb26a127f"],
  [unicode, "a4d58b33f1d9546201f66d224379fb799ad953fc92b630bcf45ea7ea71b088a82e6f197a6ea5fde733b508000a8cd907cb37388b99bbeb1aa70c884eecaf9b5e"],
];

describe.each([
  ["react-hash", root],
  ["react-hash/core", core],
])("%s compatibility", (_name, { JSHash, JSHmac, JSHmacBatch }) => {
  test.each([224, 256, 384, 512])("SHA3-%i respects WordArray.sigBytes", async bits => {
    const input = new legacy.lib.WordArray([0x61ffffff], 1);
    const expected = createHash("sha3-" + bits).update("a").digest("hex");
    await expect(JSHash(input, "SHA3-" + bits)).resolves.toBe(expected);
    expect(input.words[0]).toBe(0x61ffffff);
  });
  test.each(algorithms)("%s matches standard hashes across block boundaries", async (name, nodeName) => {
    for (const message of messages) {
      const expected = createHash(nodeName).update(message).digest("hex");
      await expect(JSHash(message, name)).resolves.toBe(expected);
    }
  });

  test.each(algorithms)("%s HMAC matches with empty, Unicode, and long keys", async (_name, nodeName, hmacName) => {
    for (const key of keys) {
      for (const message of messages) {
        const expected = createHmac(nodeName, key).update(message).digest("hex");
        await expect(JSHmac(message, key, hmacName)).resolves.toBe(expected);
      }
    }
  });

  test("keccak still produces Keccak-512 digests", async () => {
    for (const [message, expected] of keccakVectors) {
      await expect(JSHash(message, "keccak")).resolves.toBe(expected);
    }
  });

  test.each(["SHA-256", "SHA-384", "SHA-512", "keccak"])(
    "%s rejects unpaired surrogates through the Promise API",
    async algorithm => {
      for (const malformed of ["a\ud800", "\udc00a", "a\ud800b"]) {
        await expect(JSHash(malformed, algorithm)).rejects.toThrow(URIError);
      }
    }
  );

  test.each(["HmacMD5", "HmacSHA1", "HmacSHA256", "HmacSHA384", "HmacSHA512"])(
    "%s rejects malformed Unicode in either the message or the key",
    async algorithm => {
      await expect(JSHmac("\ud800", "key", algorithm)).rejects.toThrow(URIError);
      await expect(JSHmac("message", "\udfff", algorithm)).rejects.toThrow(URIError);
    }
  );

  test.each(algorithms)("%s same-key batches match independent Node HMACs", async (_name, nodeName, algorithm) => {
    const batch = Object.freeze([unicode, "", unicode, "a".repeat(129)]);
    await Promise.all(keys.map(async key => {
      await expect(JSHmacBatch(batch, key, algorithm)).resolves.toEqual(
        batch.map(message => createHmac(nodeName, key).update(message).digest("hex"))
      );
    }));
  });

  test("batches validate keys, messages and algorithms and isolate failures", async () => {
    const algo = "HmacSHA256";
    await expect(JSHmacBatch([], "", algo)).resolves.toEqual([]);
    await expect(JSHmacBatch([], "", "unknown")).rejects.toThrow("unknown algorithm is not suported");
    await expect(JSHmacBatch([], "\ud800", algo)).rejects.toThrow(URIError);
    await expect(JSHmacBatch(["ok", "\ud800"], "", algo)).rejects.toThrow(URIError);
    await expect(JSHmacBatch(new Array(2), "", algo)).rejects.toThrow(TypeError);
    await expect(JSHmacBatch("a", "", algo)).rejects.toThrow(TypeError);
    await expect(JSHmacBatch(["a"], null, algo)).rejects.toThrow(TypeError);
    await expect(JSHmacBatch(["ok"], "key", algo)).resolves.toEqual([
      createHmac("sha256", "key").update("ok").digest("hex")
    ]);
  });

  test("retains the existing unsupported-algorithm errors", async () => {
    for (const algorithm of ["MD2", "md5", "SHA3-513"]) {
      await expect(JSHash("message", algorithm)).rejects.toThrow(algorithm + " algorithm is not suported");
    }
    for (const algorithm of ["HmacKeccak", "PBEwithHmacSHA256"]) {
      await expect(JSHmac("message", "key", algorithm)).rejects.toThrow(algorithm + " algorithm is not suported");
    }
  });
});

test("both entry points retain their existing exports", () => {
  const coreNames = ["CONSTANTS", "JSHash", "JSHmac", "JSHmacBatch", "digestBytes", "hmacBytes",
    "verifyHmac", "encodeBytes", "decodeBytes", "randomBytes"];
  expect(Object.keys(core)).toEqual(expect.arrayContaining(coreNames));
  expect(Object.keys(root)).toEqual(expect.arrayContaining([...coreNames, "useHash", "useHmac", "useEncrypt", "useDecrypt"]));
  expect(root.CONSTANTS).toEqual(core.CONSTANTS);
  expect(typeof root.useHash).toBe("function");
  expect(typeof root.useHmac).toBe("function");
});

test("legacy word-array callers keep their digest and HMAC behavior", async () => {
  const message = legacy.enc.Utf8.parse(unicode);
  const key = legacy.enc.Utf8.parse("secret");
  await expect(core.JSHash(message, "SHA-512")).resolves.toBe(
    createHash("sha512").update(unicode).digest("hex")
  );
  await expect(core.JSHash(message, "keccak")).resolves.toBe(keccakVectors[4][1]);
  for (const [, nodeName, algorithm] of algorithms) {
    const expected = createHmac(nodeName, "secret").update(unicode).digest("hex");
    await expect(core.JSHmac(message, key, algorithm)).resolves.toBe(expected);
    await expect(core.JSHmac(unicode, key, algorithm)).resolves.toBe(expected);
    await expect(core.JSHmac(message, "secret", algorithm)).resolves.toBe(expected);
  }
});

test("string callers still work on engines without BigInt", async () => {
  const originalBigInt = globalThis.BigInt;
  try {
    globalThis.BigInt = undefined;
    let legacyCore;
    jest.isolateModules(() => {
      legacyCore = require("react-hash/core");
    });
    await expect(legacyCore.JSHash(unicode, "SHA-512")).resolves.toBe(
      createHash("sha512").update(unicode).digest("hex")
    );
    await expect(legacyCore.JSHash(unicode, "keccak")).resolves.toBe(keccakVectors[4][1]);
    for (const [, nodeName, algorithm] of algorithms) {
      await expect(legacyCore.JSHmacBatch([unicode, ""], "key", algorithm)).resolves.toEqual(
        [unicode, ""].map(s => createHmac(nodeName, "key").update(s).digest("hex"))
      );
    }
    await expect(legacyCore.JSHmac(unicode, "secret", "HmacSHA512")).resolves.toBe(
      createHmac("sha512", "secret").update(unicode).digest("hex")
    );
  } finally {
    globalThis.BigInt = originalBigInt;
  }
});

test("incremental legacy hashing preserves partial blocks between updates", () => {
  const chunks = ["a".repeat(17), "b".repeat(210), "c".repeat(11), unicode];
  const hasher = new legacy.algo.SHA256();
  for (const chunk of chunks) hasher.update(chunk);
  expect(legacy.format.Hex.stringify(hasher.finalize())).toBe(
    createHash("sha256").update(chunks.join("")).digest("hex")
  );
});

test("TextEncoder preserves valid pairs and rejects lone surrogates without isWellFormed", async () => {
  const originalEncoder = globalThis.TextEncoder;
  const originalWellFormed = String.prototype.isWellFormed;
  try {
    globalThis.TextEncoder = TextEncoder;
    String.prototype.isWellFormed = undefined;
    let runtimeCore;
    jest.isolateModules(() => {
      runtimeCore = require("react-hash/core");
    });

    const message = unicode.repeat(1024);
    await expect(runtimeCore.JSHash(message, "SHA-256")).resolves.toBe(
      createHash("sha256").update(message).digest("hex")
    );
    await expect(runtimeCore.JSHmac(message, unicode, "HmacSHA512")).resolves.toBe(
      createHmac("sha512", unicode).update(message).digest("hex")
    );
    await expect(runtimeCore.JSHash(message + "\ud800", "SHA-256")).rejects.toThrow(URIError);
    await expect(runtimeCore.JSHash("\udc00" + message, "SHA-256")).rejects.toThrow(URIError);
    await expect(runtimeCore.JSHmac(message, "\udfff", "HmacSHA512")).rejects.toThrow(URIError);
  } finally {
    globalThis.TextEncoder = originalEncoder;
    String.prototype.isWellFormed = originalWellFormed;
  }
});
test("the package installs without runtime dependencies and React is its only optional peer", () => {
  expect(Object.keys(manifest.dependencies || {})).toEqual([]);
  expect(Object.keys(manifest.optionalDependencies || {})).toEqual([]);
  expect(Object.keys(manifest.peerDependencies)).toEqual(["react"]);
  expect(manifest.peerDependenciesMeta.react.optional).toBe(true);
});
