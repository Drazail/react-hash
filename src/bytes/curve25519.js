import { curveFunctions as createOperations } from "./curve25519-factory.js";
import { sha512Parts } from "./sha512-parts.js";
export function curveFunctions(create, stream = sha512Parts) {
  return createOperations(create, stream);
}
async function portable() {
  return (await import("../wasm/digests.generated.js")).createDigestModule();
}
export const {
  x25519,
  x25519PublicKey,
  generateX25519KeyPair,
  ed25519PublicKey,
  ed25519Sign,
  ed25519Verify,
  generateEd25519KeyPair,
} = curveFunctions(portable);
