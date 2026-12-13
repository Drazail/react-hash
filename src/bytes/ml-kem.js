import { fixed } from "./publickey-io.js";
import { randomBytes } from "./random.js";

export function kemFunctions(run) {
  async function expandKemSeed(seed) {
    const [publicKey, privateKey] = await run("kem_keygen", [fixed(seed, 64)], [1184, 2400]);
    return { publicKey, privateKey };
  }
  async function generateMlKem768KeyPair() {
    const seed = randomBytes(64);
    try {
      return await expandKemSeed(seed);
    } finally {
      seed.fill(0);
    }
  }
  async function mlKem768Encapsulate(publicKey) {
    const pk = fixed(publicKey, 1184),
      randomness = randomBytes(32);
    try {
      const [ciphertext, sharedSecret] = await run("kem_encap", [pk, randomness], [1088, 32]);
      return { ciphertext, sharedSecret };
    } finally {
      randomness.fill(0);
    }
  }
  async function mlKem768Decapsulate(privateKey, ciphertext) {
    const [secret] = await run("kem_decap", [fixed(privateKey, 2400), fixed(ciphertext, 1088)], [32]);
    return secret;
  }
  return { expandKemSeed, generateMlKem768KeyPair, mlKem768Encapsulate, mlKem768Decapsulate };
}
