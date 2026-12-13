import { legacyHmacBatch } from "./JSHmac.js";

export default async function JSHmacBatch(messages, secret, algorithm) {
  if (!Array.isArray(messages) || typeof secret !== "string") {
    throw new TypeError("Expected an array of messages and a string key");
  }
  for (const message of messages) {
    if (typeof message !== "string") throw new TypeError("Expected a string message");
  }
  return legacyHmacBatch(messages, secret, algorithm);
}
