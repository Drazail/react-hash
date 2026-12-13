import { CONSTANTS } from "./core.js";
import type * as core from "./core.js";
import type * as aead from "./aead.js";
import type * as legacy from "./crypto-react.js";

type HmacAlgorithm = typeof CONSTANTS.HmacAlgorithms[keyof typeof CONSTANTS.HmacAlgorithms];
type StringSetter = (value: string | ((previous: string) => string)) => void;

export function useHash(
  hashAlgo?: typeof CONSTANTS.HashAlgorithms[keyof typeof CONSTANTS.HashAlgorithms],
  initialMessage?: string
): [
  digest: string | undefined,
  setAlgorithm: StringSetter,
  setMessage: StringSetter
];

type HmacResult<PreviousSecret extends string | undefined = string> = [
  tag: string | undefined,
  setAlgorithm: StringSetter,
  setMessage: StringSetter,
  setSecret: (value: string | ((previous: PreviousSecret) => string)) => void
];

export function useHmac(
  hmacAlgo: HmacAlgorithm | undefined,
  initialMessage: string | undefined,
  initialSecret: string
): HmacResult;

/** Without an initial secret, the tag is undefined until setSecret supplies one. */
export function useHmac(
  hmacAlgo?: HmacAlgorithm,
  initialMessage?: string,
  initialSecret?: string
): HmacResult<string | undefined>;

type Setter<T> = (value: T | ((previous: T) => T)) => void;
type ByteDigest<Algorithm, Length> = [
  digest: Uint8Array | undefined, setAlgorithm: Setter<Algorithm>,
  setMessage: Setter<core.ByteInput | undefined>, setOutputLength: Setter<Length>
];
type XofAlgorithm = "SHAKE128" | "SHAKE256" | "BLAKE3";
export function useDigestBytes(initialAlgorithm?: string, initialMessage?: core.ByteInput, initialOutputLength?: number): ByteDigest<string, number | undefined>;
export function useXofBytes(initialAlgorithm?: XofAlgorithm, initialMessage?: core.ByteInput, initialOutputLength?: number): ByteDigest<XofAlgorithm, number>;

type Operation = (...args: never[]) => unknown;
type AsyncRun<F extends Operation> = F extends (...args: never[]) => Promise<unknown> ? F
  : (...args: Parameters<F>) => Promise<Awaited<ReturnType<F>>>;
type Action<F extends Operation> = [run: AsyncRun<F>, pending: boolean, error: unknown];

// Preserve the profile-specific overloads of the synchronous key generator.
interface GenerateKeyAction {
  (profile: "ChaCha20-Poly1305"): Promise<aead.ChaCha20Sender>;
  (profile: Exclude<aead.AeadProfile, "ChaCha20-Poly1305">): Promise<Uint8Array>;
  (profile: aead.AeadProfile): Promise<aead.ChaCha20Sender | Uint8Array>;
}
export function useCryptoAction(operation: typeof aead.generateKey): Action<GenerateKeyAction>;
export function useCryptoAction<F extends Operation>(operation: F): Action<F>;
export function useGenerateKey(): Action<GenerateKeyAction>;

export function useHmacBatch(): Action<typeof core.JSHmacBatch>;
export function useHmacBytes(): Action<typeof core.hmacBytes>;
export function useVerifyHmac(): Action<typeof core.verifyHmac>;
export function useDigestStream(): Action<typeof core.digestStream>;
export function useCshake128(): Action<typeof core.cshake128>;
export function useCshake256(): Action<typeof core.cshake256>;
export function useKmac128(): Action<typeof core.kmac128>;
export function useKmac256(): Action<typeof core.kmac256>;

export function useEncodeBytes(): Action<typeof core.encodeBytes>;
export function useDecodeBytes(): Action<typeof core.decodeBytes>;
export function useRandomBytes(): Action<typeof core.randomBytes>;

export function useHkdfSha256(): Action<typeof core.hkdfSha256>;
export function useHkdfSha384(): Action<typeof core.hkdfSha384>;
export function useHkdfSha512(): Action<typeof core.hkdfSha512>;
export function usePbkdf2(): Action<typeof core.pbkdf2>;
export function useArgon2id(): Action<typeof core.argon2id>;
export function useHashPassword(): Action<typeof core.hashPassword>;
export function useVerifyPassword(): Action<typeof core.verifyPassword>;
export function usePasswordNeedsRehash(): Action<typeof core.passwordNeedsRehash>;

export function useAesWrapKey(): Action<typeof core.aesWrapKey>;
export function useAesUnwrapKey(): Action<typeof core.aesUnwrapKey>;
export function useCreateSecretStreamPush(): Action<typeof core.createSecretStreamPush>;
export function useCreateSecretStreamPull(): Action<typeof core.createSecretStreamPull>;

export function useExportSpki(): Action<typeof core.exportSpki>;
export function useImportSpki(): Action<typeof core.importSpki>;
export function useExportPkcs8(): Action<typeof core.exportPkcs8>;
export function useImportPkcs8(): Action<typeof core.importPkcs8>;
export function useP256SignatureToDer(): Action<typeof core.p256SignatureToDer>;
export function useP256SignatureFromDer(): Action<typeof core.p256SignatureFromDer>;

export function useGenerateX25519KeyPair(): Action<typeof core.generateX25519KeyPair>;
export function useX25519(): Action<typeof core.x25519>;
export function useX25519PublicKey(): Action<typeof core.x25519PublicKey>;
export function useGenerateEd25519KeyPair(): Action<typeof core.generateEd25519KeyPair>;
export function useEd25519PublicKey(): Action<typeof core.ed25519PublicKey>;
export function useEd25519Sign(): Action<typeof core.ed25519Sign>;
export function useEd25519Verify(): Action<typeof core.ed25519Verify>;

export function useGenerateP256KeyPair(): Action<typeof core.generateP256KeyPair>;
export function useP256PublicKey(): Action<typeof core.p256PublicKey>;
export function useP256Agree(): Action<typeof core.p256Agree>;
export function useP256Sign(): Action<typeof core.p256Sign>;
export function useP256Verify(): Action<typeof core.p256Verify>;

export function useGenerateP384KeyPair(): Action<typeof core.generateP384KeyPair>;
export function useP384PublicKey(): Action<typeof core.p384PublicKey>;
export function useP384Agree(): Action<typeof core.p384Agree>;
export function useP384Sign(): Action<typeof core.p384Sign>;
export function useP384Verify(): Action<typeof core.p384Verify>;

export function useGenerateP521KeyPair(): Action<typeof core.generateP521KeyPair>;
export function useP521PublicKey(): Action<typeof core.p521PublicKey>;
export function useP521Agree(): Action<typeof core.p521Agree>;
export function useP521Sign(): Action<typeof core.p521Sign>;
export function useP521Verify(): Action<typeof core.p521Verify>;

export function useGenerateRsaKeyPair(): Action<typeof core.generateRsaKeyPair>;
export function useRsaPssSign(): Action<typeof core.rsaPssSign>;
export function useRsaPssVerify(): Action<typeof core.rsaPssVerify>;
export function useRs256Verify(): Action<typeof core.rs256Verify>;
export function useRsaOaepEncrypt(): Action<typeof core.rsaOaepEncrypt>;
export function useRsaOaepDecrypt(): Action<typeof core.rsaOaepDecrypt>;

export function useGenerateHpkeKeyPair(): Action<typeof core.generateHpkeKeyPair>;
export function useSetupHpkeSender(): Action<typeof core.setupHpkeSender>;
export function useSetupHpkeRecipient(): Action<typeof core.setupHpkeRecipient>;
export function useHpkeSeal(): Action<typeof core.hpkeSeal>;
export function useHpkeOpen(): Action<typeof core.hpkeOpen>;

export function useGenerateMlKem768KeyPair(): Action<typeof core.generateMlKem768KeyPair>;
export function useMlKem768Encapsulate(): Action<typeof core.mlKem768Encapsulate>;
export function useMlKem768Decapsulate(): Action<typeof core.mlKem768Decapsulate>;
export function useGenerateMlDsa65KeyPair(): Action<typeof core.generateMlDsa65KeyPair>;
export function useMlDsa65Sign(): Action<typeof core.mlDsa65Sign>;
export function useMlDsa65Verify(): Action<typeof core.mlDsa65Verify>;
export function useGenerateSlhDsaShake128sKeyPair(): Action<typeof core.generateSlhDsaShake128sKeyPair>;
export function useSlhDsaShake128sSign(): Action<typeof core.slhDsaShake128sSign>;
export function useSlhDsaShake128sVerify(): Action<typeof core.slhDsaShake128sVerify>;

export function useEncrypt(): Action<typeof aead.encrypt>;
export function useDecrypt(): Action<typeof aead.decrypt>;
export function useEncryptWasm(): Action<typeof aead.encryptWasm>;
export function useDecryptWasm(): Action<typeof aead.decryptWasm>;
export function usePrepareAesGcmKey(): Action<typeof aead.prepareAesGcmKey>;

export function useCryptoReactHash(): Action<typeof legacy.hash>;
export function useCryptoReactHmac(): Action<typeof legacy.hmac>;
