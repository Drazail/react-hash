import { createHash, createHmac, webcrypto } from "node:crypto";
import { runInNewContext } from "node:vm";
import { digestBytes, hmacBytes, verifyHmac, randomBytes, decodeBytes, encodeBytes } from "react-hash/core";
import WordArray from "../src/Hash/lib/core/WordArray.js";
import randrange from "../src/Hash/lib/core/Random/PRNG.js";
import { randomBytes as portableRandomBytes } from "../src/bytes/random.js";
import legacy from "./fixtures/crypto-react.json";
import python from "./fixtures/python-hmac.json";

const binary = Uint8Array.of(0, 1, 127, 128, 255);
const algorithm = "HmacSHA256";

test.each(["md5", "sha1", "sha224", "sha256", "sha384", "sha512"])(
  "%s hashes and authenticates exact view bytes", async name => {
    const hash = name === "md5" ? "MD5" : name.toUpperCase().replace("SHA", "SHA-");
    const mac = "Hmac" + name.toUpperCase();
    const message = new DataView(binary.buffer, 1, 3);
    const key = binary.subarray(3);
    const hex = createHash(name).update(binary.subarray(1, 4)).digest("hex");
    expect(encodeBytes(await digestBytes(message, hash), "hex")).toBe(hex);
    for (const k of [key, new Uint8Array(), new Uint8Array(200)]) {
      const expected = createHmac(name, k).update(binary.subarray(1, 4)).digest("hex");
      expect(encodeBytes(await hmacBytes(message, k, mac), "hex")).toBe(expected);
      expect(await verifyHmac(message, k, mac, decodeBytes(expected, "hex"))).toBe(true);
    }
  }
);

test("inputs are consumed before the caller can mutate them", async () => {
  const message = Uint8Array.of(1, 2);
  const key = Uint8Array.of(3);
  const tag = await hmacBytes(message.buffer, key, algorithm);
  const valid = verifyHmac(message, key, algorithm, tag);
  const result = hmacBytes(message, key, algorithm);
  const original = encodeBytes(tag, "hex");
  message.fill(99); key.fill(88); tag.fill(77);
  expect(await valid).toBe(true);
  expect(encodeBytes(await result, "hex")).toBe(original);
});

test("concurrent calls keep different keys and foreign buffer views separate", async () => {
  const foreign = runInNewContext("new Uint8Array([9, 0, 255, 9])");
  expect(encodeBytes(foreign.buffer, "hex")).toBe("0900ff09");
  const message = foreign.subarray(1, 3);
  const keys = [Buffer.from([1]), Buffer.from([2])];
  const tags = await Promise.all(keys.map(key => hmacBytes(message, key, algorithm)));
  const checks = keys.flatMap((key, index) =>
    tags.map(async (tag, other) => {
      expect(await verifyHmac(message, key, algorithm, tag)).toBe(index === other);
    })
  );
  await Promise.all(checks);
});

test("verifies Python tags and rejects wrong keys, content, length and types", async () => {
  for (const vector of python.vectors) {
    const message = decodeBytes(vector.message, "hex");
    const key = decodeBytes(vector.key, "hex");
    const tag = decodeBytes(vector.tag, "hex");
    expect(await verifyHmac(message, key, vector.algorithm, tag)).toBe(true);
    expect(encodeBytes(await hmacBytes(message, key, vector.algorithm), "hex")).toBe(vector.tag);
    expect(await verifyHmac(message, binary, vector.algorithm, tag)).toBe(false);
    for (const index of [0, tag.length - 1]) {
      const changed = tag.slice();
      changed[index] ^= 1;
      expect(await verifyHmac(message, key, vector.algorithm, changed)).toBe(false);
    }
    for (const invalid of [tag.subarray(1), new Uint8Array(0), new Uint8Array(65)]) {
      expect(await verifyHmac(message, key, vector.algorithm, invalid)).toBe(false);
    }
  }
  await expect(digestBytes("abc", "MD5")).rejects.toThrow(TypeError);
  await expect(hmacBytes(binary, "key", algorithm)).rejects.toThrow(TypeError);
  await expect(verifyHmac(binary, binary, algorithm, "tag")).rejects.toThrow(TypeError);
  await expect(verifyHmac(binary, binary, "invalid", new Uint8Array(65))).rejects.toThrow(/not suported/);
});

test("legacy SHA3 fixtures remain Keccak-512; binary APIs also work without BigInt", async () => {
  const previous = globalThis.BigInt;
  try {
    globalThis.BigInt = undefined;
    let fallback;
    jest.isolateModules(() => { fallback = require("../core.js"); });
    for (const row of legacy.records.slice(0, 3)) {
      const message = decodeBytes(row.message, "utf8");
      const key = decodeBytes(row.key, "utf8");
      for (const digest of [digestBytes, fallback.digestBytes]) {
        expect(encodeBytes(await digest(message, "keccak"), "hex")).toBe(row.hashes.SHA3.value);
      }
      expect(await fallback.verifyHmac(message, key, algorithm, decodeBytes(row.macs.HmacSHA256.value, "hex"))).toBe(true);
    }
    for (const vector of python.vectors) {
      const message = decodeBytes(vector.message, "hex");
      const key = decodeBytes(vector.key, "hex");
      const tag = await fallback.hmacBytes(message, key, vector.algorithm);
      expect(encodeBytes(tag, "hex")).toBe(vector.tag);
    }
  } finally { globalThis.BigInt = previous; }
});

test("codecs preserve bytes, offsets, UTF-8 BOM, and canonical alphabets", () => {
  for (const [format, encoded] of [["hex","00017f80ff"], ["base64","AAF/gP8="], ["base64url","AAF_gP8"]]) {
    expect(encodeBytes(binary, format)).toBe(encoded);
    expect(decodeBytes(encoded, format)).toEqual(binary);
    expect(encodeBytes(decodeBytes("", format), format)).toBe("");
  }
  expect(encodeBytes(new DataView(binary.buffer, 3, 2), "hex")).toBe("80ff");
  expect(decodeBytes("0AFF", "hex")).toEqual(Uint8Array.of(10,255));
  const text = "\ufeffa\0🌍";
  expect(encodeBytes(decodeBytes(text, "utf8"), "utf8")).toBe(text);
  expect(() => decodeBytes("\ud800", "utf8")).toThrow(URIError);
  expect(() => encodeBytes(binary, "utf8")).toThrow();
  for (const [s, format] of [["ab!", "hex"], ["a", "hex"], [" YQ==", "base64"],
    ["YR==","base64"], ["YQ","base64"], ["YQ==","base64url"], ["//8","base64url"]]) {
    expect(() => decodeBytes(s, format)).toThrow();
  }
});

test("randomness uses exact-length system requests and preserves legacy words", () => {
  const fill = jest.spyOn(globalThis.crypto, "getRandomValues").mockImplementation(bytes => {
    bytes.fill(0xab);
    return bytes;
  });
  try {
    expect(randomBytes(0)).toHaveLength(0);
    expect(portableRandomBytes(65537)).toHaveLength(65537);
    expect(fill.mock.calls.map(([part]) => part.length)).toEqual([65536, 1]);
    const words = WordArray.random(5);
    expect(words.sigBytes).toBe(5);
    expect(words.toString()).toBe("ababababab");
    fill.mockImplementationOnce(bytes => bytes.fill(255)).mockImplementationOnce(bytes => bytes.fill(2));
    expect(randrange(10, 13)).toBe(12);
    expect(randrange(-4, -3)).toBe(-4);
    for (const length of [-1, 1.5, NaN, Infinity, 2 ** 31]) expect(() => randomBytes(length)).toThrow(RangeError);
  } finally { fill.mockRestore(); }
});

test("Node core obtains random bytes from Node Web Crypto", () => {
  const systemFill = jest.spyOn(webcrypto, "getRandomValues");
  try {
    expect(randomBytes(65537)).toHaveLength(65537);
    expect(systemFill.mock.calls.map(([part]) => part.byteLength)).toEqual([65536, 1]);
  } finally { systemFill.mockRestore(); }
});

test("portable entropy fails closed while deterministic hashing remains usable", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  try {
    Object.defineProperty(globalThis, "crypto", { configurable: true, value: undefined });
    expect(() => portableRandomBytes(1)).toThrow(/secure random/i);
    expect(() => WordArray.random(1)).toThrow(/secure random/i);
    expect(() => randrange(0, 5)).toThrow(/secure random/i);
    expect(await digestBytes(binary, "SHA-256")).toHaveLength(32);
    expect(portableRandomBytes(0)).toHaveLength(0);
    const failure = new Error("provider failed");
    Object.defineProperty(globalThis, "crypto", { configurable: true, value: {
      getRandomValues() { throw failure; }
    } });
    expect(() => portableRandomBytes(1)).toThrow(failure);
  } finally { Object.defineProperty(globalThis, "crypto", descriptor); }
});
