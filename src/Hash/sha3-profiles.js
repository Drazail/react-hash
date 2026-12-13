// FIPS 202 fixed-output hashes. Legacy "keccak" uses separate domain padding.
export function sha3Bits(algorithm) {
  switch (algorithm) {
    case "SHA3-224": return 224;
    case "SHA3-256": return 256;
    case "SHA3-384": return 384;
    case "SHA3-512": return 512;
    default: return 0;
  }
}

export function shakeRate(algorithm) {
  if (algorithm === "SHAKE128") return 168;
  if (algorithm === "SHAKE256") return 136;
  throw new RangeError("Expected SHAKE128 or SHAKE256");
}

export function checkXofLength(length) {
  if (!Number.isSafeInteger(length) || length < 0 || length > 0xffffffff) {
    throw new RangeError("Expected an unsigned 32-bit output length in bytes");
  }
}
