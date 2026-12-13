import { deriveHkdf, derivePbkdf2 as derive, wideHkdf } from "./kdf-functions.js";
import { portableMac } from "./wide-mac.js";
export const derivePbkdf2 = (create, password, salt, options, mac = portableMac) => derive(create, password, salt, options, mac);
export * from "./kdf-functions.js";
async function portableModule() {
  const { createDigestModule } = await import("../wasm/digests.generated.js");
  return createDigestModule();
}

export async function hkdfSha256(ikm, salt, info, length) {
  return deriveHkdf(portableModule, ikm, salt, info, length);
}
export async function pbkdf2(password, salt, options) {
  return derivePbkdf2(portableModule, password, salt, options);
}

export const hkdfSha384 = (...args) => wideHkdf(portableMac, 48, ...args);
export const hkdfSha512 = (...args) => wideHkdf(portableMac, 64, ...args);
