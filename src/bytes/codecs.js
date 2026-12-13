import Utf8 from "../Hash/lib/core/Utf8.js";
import WordArray from "../Hash/lib/core/WordArray.js";

export function byteView(input) {
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  // Use the intrinsic brand check so buffers from another realm work as well.
  bufferLength.call(input);
  return new Uint8Array(input);
}
const bufferLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength").get;

const HEX = "0123456789abcdef";
const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const BASE64URL = BASE64.slice(0, 62) + "-_";

function toBase64(bytes, alphabet) {
  let result = "", buffer = 0, bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      bits -= 6;
      result += alphabet[(buffer >>> bits) & 63];
    }
  }
  if (bits) result += alphabet[(buffer << (6 - bits)) & 63];
  if (alphabet === BASE64) result += "=".repeat((4 - result.length % 4) % 4);
  return result;
}

function fromBase64(text, alphabet) {
  let length = text.length;
  if (alphabet === BASE64) {
    if (length % 4) throw new Error("Invalid Base64 padding");
    if (text.endsWith("==")) length -= 2;
    else if (text.endsWith("=")) length--;
  }
  if (length % 4 === 1) throw new Error("Invalid Base64 length");
  const output = new Uint8Array(Math.floor(length * 6 / 8));
  let buffer = 0, bits = 0, offset = 0;
  for (let i = 0; i < length; i++) {
    const digit = alphabet.indexOf(text[i]);
    if (digit < 0) throw new Error("Invalid Base64 character");
    buffer = (buffer << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output[offset++] = buffer >>> bits;
    }
  }
  if (buffer & ((1 << bits) - 1)) throw new Error("Nonzero Base64 padding bits");
  return output;
}

export function encodeBytes(input, encoding) {
  const bytes = byteView(input);
  switch (encoding) {
    case "hex": {
      let text = "";
      for (const byte of bytes) text += HEX[byte >>> 4] + HEX[byte & 15];
      return text;
    }
    case "base64": return toBase64(bytes, BASE64);
    case "base64url": return toBase64(bytes, BASE64URL);
    case "utf8": return Utf8.stringify(new WordArray(bytes));
    default: throw new Error("Unsupported byte encoding: " + encoding);
  }
}

export function decodeBytes(text, encoding) {
  if (typeof text !== "string") throw new TypeError("Expected a string");
  switch (encoding) {
    case "hex": {
      if (text.length % 2 || /[^0-9a-f]/i.test(text)) throw new Error("Invalid hexadecimal string");
      const bytes = new Uint8Array(text.length / 2);
      for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(text.slice(2 * i, 2 * i + 2), 16);
      return bytes;
    }
    case "base64": return fromBase64(text, BASE64);
    case "base64url": return fromBase64(text, BASE64URL);
    case "utf8": return wordBytes(Utf8.parse(text));
    default: throw new Error("Unsupported byte encoding: " + encoding);
  }
}

export function wordBytes({ words, sigBytes }) {
  const bytes = new Uint8Array(sigBytes);
  let i = 0;
  for (; i + 4 <= sigBytes; i += 4) {
    const word = words[i >>> 2];
    bytes[i] = word >>> 24; bytes[i+1] = word >>> 16;
    bytes[i+2] = word >>> 8; bytes[i+3] = word;
  }
  for (; i < sigBytes; i++) bytes[i] = words[i >>> 2] >>> (24 - 8 * (i % 4));
  return bytes;
}
