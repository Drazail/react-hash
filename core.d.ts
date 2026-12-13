export namespace CONSTANTS {
  export namespace HashAlgorithms {
    export const md2: "MD2";
    export const md5: "MD5";
    export const sha1: "SHA-1";
    export const sha224: "SHA-224";
    export const sha256: "SHA-256";
    export const sha384: "SHA-384";
    export const sha512: "SHA-512";
    export const keccak: "keccak";
    export const sha3: "SHA3";
    export const sha3_224: "SHA3-224";
    export const sha3_256: "SHA3-256";
    export const sha3_384: "SHA3-384";
    export const sha3_512: "SHA3-512";
    export const sha512_224: "SHA-512/224";
    export const sha512_256: "SHA-512/256";
    export const ripemd160: "RIPEMD-160";
    export const blake2s: "BLAKE2s";
    export const blake2b: "BLAKE2b";
    export const blake3: "BLAKE3";
  }
  export namespace HmacAlgorithms {
    export const HmacMD5: "HmacMD5";
    export const HmacRIPEMD160: "HmacRIPEMD160";
    export const HmacSHA3_256: "HMAC-SHA3-256";
    export const HmacSHA3_512: "HMAC-SHA3-512";
    export const HmacSHA3: "HmacSHA3";
    export const HmacSHA1: "HmacSHA1";
    export const HmacSHA224: "HmacSHA224";
    export const HmacSHA256: "HmacSHA256";
    export const HmacSHA384: "HmacSHA384";
    export const HmacSHA512: "HmacSHA512";
    export const PBEwithHmacSHA: "PBEwithHmacSHA";
    export const PBEwithHmacSHA1: "PBEwithHmacSHA1";
    export const PBEwithHmacSHA224: "PBEwithHmacSHA224";
    export const PBEwithHmacSHA256: "PBEwithHmacSHA256";
    export const PBEwithHmacSHA384: "PBEwithHmacSHA384";
    export const PBEwithHmacSHA512: "PBEwithHmacSHA512";
  }
}

export function JSHash(message: string, algorithm: string): Promise<string>;

export function JSHmac(
  message: string,
  secret: string,
  algorithm: string
): Promise<string>;

export function JSHmacBatch(
  messages: readonly string[],
  secret: string,
  algorithm: string
): Promise<string[]>;

/** Typed views use their exact byte offset and byte length. */
export type ByteInput = ArrayBuffer | ArrayBufferView;
export type ByteEncoding = "utf8" | "hex" | "base64" | "base64url";
export function digestBytes(message: ByteInput, algorithm: string): Promise<Uint8Array>;
export function digestBytes(message: ByteInput, algorithm: "BLAKE2s" | "BLAKE2b" | "BLAKE3", options: { outputLength: number }): Promise<Uint8Array>;
export function xofBytes(message: ByteInput, algorithm: "SHAKE128" | "SHAKE256" | "BLAKE3", outputLength: number): Promise<Uint8Array>;
export function hmacBytes(message: ByteInput, key: ByteInput, algorithm: string): Promise<Uint8Array>;
export function verifyHmac(message: ByteInput, key: ByteInput, algorithm: string, tag: ByteInput): Promise<boolean>;
export function hkdfSha256(ikm: ByteInput, salt: ByteInput, info: ByteInput, length: number): Promise<Uint8Array>;
export const hkdfSha384: typeof hkdfSha256;
export const hkdfSha512: typeof hkdfSha256;
export function cshake128(message: ByteInput, length: number, functionName?: ByteInput, customization?: ByteInput): Promise<Uint8Array>;
export const cshake256: typeof cshake128;
export function kmac128(key: ByteInput, message: ByteInput, length: number, customization?: ByteInput): Promise<Uint8Array>;
export const kmac256: typeof kmac128;
export type KeyWrapProfile = "AES-KW" | "AES-KWP";
export function aesWrapKey(profile: KeyWrapProfile, kek: ByteInput, key: ByteInput): Promise<Uint8Array>;
export function aesUnwrapKey(profile: KeyWrapProfile, kek: ByteInput, wrapped: ByteInput): Promise<Uint8Array>;
export function pbkdf2(password: ByteInput, salt: ByteInput, options: { prf: "HMAC-SHA256" | "HMAC-SHA384" | "HMAC-SHA512"; iterations: number; length: number }): Promise<Uint8Array>;
export interface DigestAbortSignal {
  readonly aborted: boolean; readonly reason?: unknown;
  addEventListener(type: "abort", listener: () => void, options?: { once?: boolean }): void;
  removeEventListener(type: "abort", listener: () => void): void;
}
export function digestStream(chunks: Iterable<ByteInput> | AsyncIterable<ByteInput>, algorithm: string, options?: { outputLength?: number; signal?: DigestAbortSignal }): Promise<Uint8Array>;
export interface Argon2Policy { memoryKiB?: number; passes?: number; lanes?: number; length?: number }
export function argon2id(password: ByteInput, salt: ByteInput, options?: Argon2Policy & { secret?: ByteInput; associatedData?: ByteInput; signal?: { readonly aborted: boolean } }): Promise<Uint8Array>;
export function hashPassword(password: ByteInput, options?: Argon2Policy): Promise<string>;
export function verifyPassword(password: ByteInput, record: string): Promise<boolean>;
export function passwordNeedsRehash(record: string, target?: Argon2Policy): boolean;
export interface RawKeyPair { privateKey: Uint8Array; publicKey: Uint8Array }
export type CurveKeyType = "X25519" | "Ed25519" | "P-256" | "P-384" | "P-521";
export function exportSpki(curve: CurveKeyType, publicKey: ByteInput): Uint8Array;
export function importSpki(curve: CurveKeyType, der: ByteInput): Uint8Array;
export function exportPkcs8(curve: CurveKeyType, privateKey: ByteInput): Uint8Array;
export function importPkcs8(curve: CurveKeyType, der: ByteInput): Uint8Array;
export function p256SignatureToDer(signature: ByteInput): Uint8Array;
export function p256SignatureFromDer(der: ByteInput): Uint8Array;
export type SecretStreamTag = 0 | 1 | 2 | 3;
export function createSecretStreamPush(key: ByteInput): Promise<{ header: Uint8Array; push(message: ByteInput, tag?: SecretStreamTag, aad?: ByteInput): Uint8Array; finish(): void; close(): void }>;
export function createSecretStreamPull(key: ByteInput, header: ByteInput): Promise<{ pull(packet: ByteInput, aad?: ByteInput): {message: Uint8Array; tag: SecretStreamTag}; finish(): void; close(): void }>;
export type HpkeSuite = "X25519-HKDF-SHA256-AES-128-GCM" | "P-256-HKDF-SHA256-AES-128-GCM" | "X25519-HKDF-SHA256-ChaCha20Poly1305" | "MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05";
export function generateHpkeKeyPair(suite: HpkeSuite): Promise<RawKeyPair>;
export interface HpkeContext { exportSecret(context: ByteInput, length: number): Promise<Uint8Array>; close(): void }
export interface HpkeSender extends HpkeContext { enc: Uint8Array; seal(message: ByteInput, aad?: ByteInput): Promise<Uint8Array> }
export interface HpkeRecipient extends HpkeContext { open(ciphertext: ByteInput, aad?: ByteInput): Promise<Uint8Array> }
export function setupHpkeSender(suite: HpkeSuite, publicKey: ByteInput, info?: ByteInput): Promise<HpkeSender>;
export function setupHpkeRecipient(suite: HpkeSuite, privateKey: ByteInput, enc: ByteInput, info?: ByteInput): Promise<HpkeRecipient>;
export function hpkeSeal(suite: HpkeSuite, publicKey: ByteInput, plaintext: ByteInput, info?: ByteInput, aad?: ByteInput): Promise<Uint8Array>;
export function hpkeOpen(suite: HpkeSuite, privateKey: ByteInput, packet: ByteInput, info?: ByteInput, aad?: ByteInput): Promise<Uint8Array>;
export interface RsaPublicKey { kty: "RSA"; e: string; n: string; alg?: string; use?: string; key_ops?: readonly string[] }
export interface RsaPrivateKey extends RsaPublicKey { d: string; p: string; q: string; dp?: string; dq?: string; qi?: string }
export type PssProfile = "PS256" | "PS384" | "PS512";
export function rs256Verify(key: RsaPublicKey, message: ByteInput, signature: ByteInput): Promise<boolean>;
export function generateRsaKeyPair(algorithm: PssProfile | "RSA-OAEP-256", bits?: 2048 | 3072 | 4096): Promise<{publicKey: RsaPublicKey; privateKey: RsaPrivateKey}>;
export function rsaPssSign(key: RsaPrivateKey, message: ByteInput, profile?: PssProfile): Promise<Uint8Array>;
export function rsaPssVerify(key: RsaPublicKey, message: ByteInput, signature: ByteInput, profile?: PssProfile): Promise<boolean>;
export function rsaOaepEncrypt(key: RsaPublicKey, message: ByteInput, label?: ByteInput): Promise<Uint8Array>;
export function rsaOaepDecrypt(key: RsaPrivateKey, ciphertext: ByteInput, label?: ByteInput): Promise<Uint8Array>;
export function generateP256KeyPair(): Promise<RawKeyPair>;
export function p256PublicKey(privateKey: ByteInput): Promise<Uint8Array>;
export function p256Agree(privateKey: ByteInput, publicKey: ByteInput): Promise<Uint8Array>;
export function p256Sign(privateKey: ByteInput, message: ByteInput): Promise<Uint8Array>;
export function p256Verify(publicKey: ByteInput, message: ByteInput, signature: ByteInput): Promise<boolean>;
export function generateMlKem768KeyPair(): Promise<RawKeyPair>;
export function generateMlDsa65KeyPair(): Promise<RawKeyPair>;
export function generateSlhDsaShake128sKeyPair(): Promise<RawKeyPair>;
export function slhDsaShake128sSign(privateKey: ByteInput, message: ByteInput, context?: ByteInput): Promise<Uint8Array>;
export function slhDsaShake128sVerify(publicKey: ByteInput, message: ByteInput, signature: ByteInput, context?: ByteInput): Promise<boolean>;
export function mlDsa65Sign(privateKey: ByteInput, message: ByteInput, context?: ByteInput): Promise<Uint8Array>;
export function mlDsa65Verify(publicKey: ByteInput, message: ByteInput, signature: ByteInput, context?: ByteInput): Promise<boolean>;
export function mlKem768Encapsulate(publicKey: ByteInput): Promise<{ ciphertext: Uint8Array; sharedSecret: Uint8Array }>;
export function mlKem768Decapsulate(privateKey: ByteInput, ciphertext: ByteInput): Promise<Uint8Array>;
export function x25519(privateKey: ByteInput, publicKey: ByteInput): Promise<Uint8Array>;
export function x25519PublicKey(privateKey: ByteInput): Promise<Uint8Array>;
export function generateX25519KeyPair(): Promise<RawKeyPair>;
export function ed25519PublicKey(seed: ByteInput): Promise<Uint8Array>;
export function generateEd25519KeyPair(): Promise<RawKeyPair>;
export function ed25519Sign(seed: ByteInput, message: ByteInput): Promise<Uint8Array>;
export function ed25519Verify(publicKey: ByteInput, message: ByteInput, signature: ByteInput): Promise<boolean>;
export function randomBytes(length: number): Uint8Array;
export function encodeBytes(input: ByteInput, encoding: ByteEncoding): string;
export function decodeBytes(text: string, encoding: ByteEncoding): Uint8Array;

export const generateP384KeyPair: typeof generateP256KeyPair;
export const p384PublicKey: typeof p256PublicKey;
export const p384Agree: typeof p256Agree;
export const p384Sign: typeof p256Sign;
export const p384Verify: typeof p256Verify;
export const generateP521KeyPair: typeof generateP256KeyPair;
export const p521PublicKey: typeof p256PublicKey;
export const p521Agree: typeof p256Agree;
export const p521Sign: typeof p256Sign;
export const p521Verify: typeof p256Verify;
