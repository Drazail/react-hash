import { pqFunctions as createOperations } from "./pq-factory.js";
import { portableMath } from "./publickey-kernel.js";
export { portableMath } from "./publickey-kernel.js";

export async function portablePq() {
  return (await import("../wasm/pq.generated.js")).createPqModule();
}

import { sha2Digest } from "./sha2.js";
const sha256 = message => sha2Digest(message, "SHA-256");
export function pqFunctions(create, math = portableMath, hash = sha256, wideHash = sha2Digest) {
  return createOperations(create, math, hash, wideHash);
}
export const {
  p384PublicKey,
  generateP384KeyPair,
  p384Agree,
  p384Sign,
  p384Verify,
  p521PublicKey,
  generateP521KeyPair,
  p521Agree,
  p521Sign,
  p521Verify,
  p256PublicKey,
  generateP256KeyPair,
  p256Agree,
  p256Sign,
  p256Verify,
  generateMlKem768KeyPair,
  mlKem768Encapsulate,
  mlKem768Decapsulate,
  generateMlDsa65KeyPair,
  mlDsa65Sign,
  mlDsa65Verify,
  generateSlhDsaShake128sKeyPair,
  slhDsaShake128sSign,
  slhDsaShake128sVerify,
} = pqFunctions(portablePq);
