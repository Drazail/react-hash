import { streamFunctions, wrapFunctions } from "./cipher-factory.js";
export { cipherAead, streamFunctions, wrapFunctions } from "./cipher-factory.js";
export async function portableCipher() {
  return (await import("../wasm/cipher.generated.js")).createCipherModule();
}
export const { createSecretStreamPush, createSecretStreamPull } = streamFunctions(portableCipher);
export const { aesWrapKey, aesUnwrapKey } = wrapFunctions(portableCipher);
