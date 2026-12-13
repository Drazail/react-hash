import { createRunner } from "./publickey-io.js";
import { kemFunctions } from "./ml-kem.js";
import { mlDsaFunctions, slhDsaFunctions } from "./pq-signatures.js";
import { p256Functions, p384Functions, p521Functions } from "./prime-curves.js";

export function pqFunctions(create, math, sha256, wideHash) {
  const pq = createRunner(create), ec = createRunner(math);
  return {
    ...kemFunctions(pq), ...mlDsaFunctions(pq), ...slhDsaFunctions(pq),
    ...p256Functions(ec, sha256),
    ...p384Functions(ec, message => wideHash(message, "SHA-384")),
    ...p521Functions(ec, message => wideHash(message, "SHA-512")),
  };
}
