import lib from "../Hash/lib/index.js";
import { create as createDigestModule } from "../wasm/ripemd160.generated.js";
import { runDigest, kernelMac } from "./digest-kernel.js";
import { encodeBytes, decodeBytes, wordBytes } from "./codecs.js";

const { WordArray } = lib.lib;
const bytes = (value) => wordBytes(typeof value === "string" ? lib.enc.Utf8.parse(value) : value);
function ripemd(message, key, mac) {
  const module = createDigestModule(),
    data = bytes(message);
  let secret;
  try {
    if (mac) {
      secret = bytes(key);
      return new WordArray(kernelMac(module, 1, [data], secret));
    }
    return new WordArray(runDigest(module, 1, [data]));
  } finally {
    data.fill(0);
    if (secret) secret.fill(0);
    new Uint8Array(module.memory.buffer).fill(0);
  }
}
export const HashAlgorithms = {
  MD5: lib.MD5,
  SHA1: lib.SHA1,
  SHA224: lib.SHA224,
  SHA256: lib.SHA256,
  SHA384: lib.SHA384,
  SHA512: lib.SHA512,
  SHA3: lib.SHA3,
  RIPEMD160: (message) => ripemd(message, undefined, false),
};
export const HmacAlgorithms = {
  HmacMD5: lib.HmacMD5,
  HmacSHA1: lib.HmacSHA1,
  HmacSHA224: lib.HmacSHA224,
  HmacSHA256: lib.HmacSHA256,
  HmacSHA384: lib.HmacSHA384,
  HmacSHA512: lib.HmacSHA512,
  HmacSHA3: lib.HmacSHA3,
  HmacRIPEMD160: (message, key) => ripemd(message, key, true),
};
export const Encoders = {
  hex: lib.enc.Hex,
  latin1: lib.enc.Latin1,
  utf8: lib.enc.Utf8,
  Base64: {
    stringify: (value) => encodeBytes(wordBytes(value), "base64"),
    parse: (text) => new WordArray(decodeBytes(text, "base64")),
  },
  utf16: {
    stringify({ words, sigBytes }) {
      let text = "";
      for (let i = 0; i < sigBytes; i += 2)
        text += String.fromCharCode((words[i >>> 2] >>> (16 - 8 * (i % 4))) & 65535);
      return text;
    },
    parse(text) {
      const data = new Uint8Array(2 * text.length);
      for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        data[2 * i] = c >>> 8;
        data[2 * i + 1] = c;
      }
      return new WordArray(data);
    },
  },
};
export async function hash(message = "message", algorithm = HashAlgorithms.MD5, encoder = Encoders.hex) {
  return encoder.stringify(algorithm(message));
}
export async function hmac(message, secret, algorithm = HmacAlgorithms.HmacMD5, encoder = Encoders.hex) {
  return encoder.stringify(algorithm(message, secret));
}
