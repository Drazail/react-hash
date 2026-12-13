import { portableCipher, cipherAead } from "./cipher-kernel.js";
import { chachaAead } from "./chacha.js";
import { curveFunctions } from "./curve25519.js";
import { pqFunctions, portablePq } from "./pq.js";
import { sha3Bytes, shakeBytes } from "../Hash/lib/sha3.js";
import { hpkeOperations } from "./hpke-operations.js";

function portableCipherOperation(op, algorithm, key, nonce, data, aad) {
  if (algorithm === "ChaCha20-Poly1305") return chachaAead(op, key, nonce, data, aad);
  return portableCipher().then(module => cipherAead(module, op, algorithm, key, nonce, data, aad));
}
function portableSponge(algorithm, input, length) {
  return algorithm === "SHAKE256" ? shakeBytes(input, algorithm, length) : sha3Bytes(input, 256);
}
export function hpkeFunctions(create, createPq, cipher = portableCipherOperation, sponge = portableSponge, math) {
  return hpkeOperations(create, curveFunctions(create), pqFunctions(createPq, math), cipher, sponge);
}
async function portable() {
  return (await import("../wasm/digests.generated.js")).createDigestModule();
}
export const { generateHpkeKeyPair, setupHpkeSender, setupHpkeRecipient, hpkeSeal, hpkeOpen } = hpkeFunctions(
  portable,
  portablePq,
);
