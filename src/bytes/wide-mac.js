import { HmacSHA384 } from "../Hash/lib/sha384.js";
import { HmacSHA512 } from "../Hash/lib/sha512.js";
import WordArray from "../Hash/lib/core/WordArray.js";
import { hostHashes } from "../Hash/host.js";
import { wordBytes } from "./codecs.js";

export function portableMac(name) {
  const mac = name === "HmacSHA384" ? HmacSHA384 : HmacSHA512;
  return (message, key) => hostHashes?.hmac(message, key, name) ?? wordBytes(mac(message, new WordArray(key)));
}
