/* eslint linebreak-style: ["error", "windows"] */

const CONSTANTS = {
  HashAlgorithms: {
    md2: "MD2",
    md5: "MD5",
    sha1: "SHA-1",
    sha224: "SHA-224",
    sha256: "SHA-256",
    sha384: "SHA-384",
    sha512: "SHA-512",
    keccak: "keccak",
    sha3: "SHA3",
    sha3_224: "SHA3-224",
    sha3_256: "SHA3-256",
    sha3_384: "SHA3-384",
    sha3_512: "SHA3-512",
    sha512_224: "SHA-512/224",
    sha512_256: "SHA-512/256",
    ripemd160: "RIPEMD-160",
    blake2s: "BLAKE2s",
    blake2b: "BLAKE2b",
    blake3: "BLAKE3",
  },

  HmacAlgorithms: {
    HmacMD5: "HmacMD5",
    HmacRIPEMD160: "HmacRIPEMD160",
    HmacSHA3_256: "HMAC-SHA3-256",
    HmacSHA3_512: "HMAC-SHA3-512",
    HmacSHA3: "HmacSHA3",
    HmacSHA1: "HmacSHA1",
    HmacSHA224: "HmacSHA224",
    HmacSHA256: "HmacSHA256",
    HmacSHA384: "HmacSHA384",
    HmacSHA512: "HmacSHA512",
    HmacKeccak: "HmacKeccak",
    PBEwithHmacSHA: "PBEwithHmacSHA",
    PBEwithHmacSHA1: "PBEwithHmacSHA1",
    PBEwithHmacSHA224: "PBEwithHmacSHA224",
    PBEwithHmacSHA256: "PBEwithHmacSHA256",
    PBEwithHmacSHA384: "PBEwithHmacSHA384",
    PBEwithHmacSHA512: "PBEwithHmacSHA512",
  },
};

export default CONSTANTS;
