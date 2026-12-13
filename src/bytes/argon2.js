import { deriveArgon, createRecord, verifyRecord } from "./argon2-functions.js";
export * from "./argon2-functions.js";
async function portable() {
  return (await import("../wasm/digests.generated.js")).createDigestModule();
}
export const argon2id = (password, salt, options) => deriveArgon(portable, password, salt, options);
export const hashPassword = (password, options) => createRecord(portable, password, options);
export const verifyPassword = (password, record) => verifyRecord(portable, password, record);
