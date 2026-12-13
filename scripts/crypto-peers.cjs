const crypto = require("node:crypto");

function canExchangeSignature(profile) {
  try {
    const { privateKey, publicKey } = crypto.generateKeyPairSync(profile);
    const data = Buffer.alloc(0), context = Buffer.of(1);
    const signature = crypto.sign(null, data, { key: privateKey, context });
    return crypto.verify(null, data, { key: publicKey, context }, signature) &&
      !crypto.verify(null, data, publicKey, signature);
  } catch { return false; }
}
const signaturesAvailable = Object.fromEntries(
  ["ml-dsa-65", "slh-dsa-shake-128s"].map(profile => [profile, canExchangeSignature(profile)])
);
const kemAvailable = typeof crypto.encapsulate === "function" && typeof crypto.decapsulate === "function";
const argonAvailable = typeof crypto.argon2Sync === "function";
module.exports = { signaturesAvailable, kemAvailable, argonAvailable };

if (require.main === module) {
  const required = { ...signaturesAvailable, "ML-KEM": kemAvailable, Argon2id: argonAvailable };
  const missing = Object.keys(required).filter(name => !required[name]);
  if (missing.length) throw new Error("Release verification requires host support for " + missing.join(", "));
}
