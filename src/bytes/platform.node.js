import { timingSafeEqual, webcrypto } from "node:crypto";

export function entropyProvider() {
  return webcrypto;
}

export function equalTags(actual, expected) {
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
