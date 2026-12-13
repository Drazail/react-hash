import * as core from "react-hash/core";
import { useCryptoAction } from "./useCryptoAction.js";

export function useHmacBatch() { return useCryptoAction(core.JSHmacBatch); }
export function useHmacBytes() { return useCryptoAction(core.hmacBytes); }
export function useVerifyHmac() { return useCryptoAction(core.verifyHmac); }
export function useDigestStream() { return useCryptoAction(core.digestStream); }
export function useCshake128() { return useCryptoAction(core.cshake128); }
export function useCshake256() { return useCryptoAction(core.cshake256); }
export function useKmac128() { return useCryptoAction(core.kmac128); }
export function useKmac256() { return useCryptoAction(core.kmac256); }

export function useEncodeBytes() { return useCryptoAction(core.encodeBytes); }
export function useDecodeBytes() { return useCryptoAction(core.decodeBytes); }
export function useRandomBytes() { return useCryptoAction(core.randomBytes); }

export function useHkdfSha256() { return useCryptoAction(core.hkdfSha256); }
export function useHkdfSha384() { return useCryptoAction(core.hkdfSha384); }
export function useHkdfSha512() { return useCryptoAction(core.hkdfSha512); }
export function usePbkdf2() { return useCryptoAction(core.pbkdf2); }
export function useArgon2id() { return useCryptoAction(core.argon2id); }
export function useHashPassword() { return useCryptoAction(core.hashPassword); }
export function useVerifyPassword() { return useCryptoAction(core.verifyPassword); }
export function usePasswordNeedsRehash() { return useCryptoAction(core.passwordNeedsRehash); }

export function useAesWrapKey() { return useCryptoAction(core.aesWrapKey); }
export function useAesUnwrapKey() { return useCryptoAction(core.aesUnwrapKey); }
export function useCreateSecretStreamPush() { return useCryptoAction(core.createSecretStreamPush); }
export function useCreateSecretStreamPull() { return useCryptoAction(core.createSecretStreamPull); }

export function useExportSpki() { return useCryptoAction(core.exportSpki); }
export function useImportSpki() { return useCryptoAction(core.importSpki); }
export function useExportPkcs8() { return useCryptoAction(core.exportPkcs8); }
export function useImportPkcs8() { return useCryptoAction(core.importPkcs8); }
export function useP256SignatureToDer() { return useCryptoAction(core.p256SignatureToDer); }
export function useP256SignatureFromDer() { return useCryptoAction(core.p256SignatureFromDer); }

export function useGenerateX25519KeyPair() { return useCryptoAction(core.generateX25519KeyPair); }
export function useX25519() { return useCryptoAction(core.x25519); }
export function useX25519PublicKey() { return useCryptoAction(core.x25519PublicKey); }
export function useGenerateEd25519KeyPair() { return useCryptoAction(core.generateEd25519KeyPair); }
export function useEd25519PublicKey() { return useCryptoAction(core.ed25519PublicKey); }
export function useEd25519Sign() { return useCryptoAction(core.ed25519Sign); }
export function useEd25519Verify() { return useCryptoAction(core.ed25519Verify); }

export function useGenerateP256KeyPair() { return useCryptoAction(core.generateP256KeyPair); }
export function useP256PublicKey() { return useCryptoAction(core.p256PublicKey); }
export function useP256Agree() { return useCryptoAction(core.p256Agree); }
export function useP256Sign() { return useCryptoAction(core.p256Sign); }
export function useP256Verify() { return useCryptoAction(core.p256Verify); }

export function useGenerateP384KeyPair() { return useCryptoAction(core.generateP384KeyPair); }
export function useP384PublicKey() { return useCryptoAction(core.p384PublicKey); }
export function useP384Agree() { return useCryptoAction(core.p384Agree); }
export function useP384Sign() { return useCryptoAction(core.p384Sign); }
export function useP384Verify() { return useCryptoAction(core.p384Verify); }

export function useGenerateP521KeyPair() { return useCryptoAction(core.generateP521KeyPair); }
export function useP521PublicKey() { return useCryptoAction(core.p521PublicKey); }
export function useP521Agree() { return useCryptoAction(core.p521Agree); }
export function useP521Sign() { return useCryptoAction(core.p521Sign); }
export function useP521Verify() { return useCryptoAction(core.p521Verify); }

export function useGenerateRsaKeyPair() { return useCryptoAction(core.generateRsaKeyPair); }
export function useRsaPssSign() { return useCryptoAction(core.rsaPssSign); }
export function useRsaPssVerify() { return useCryptoAction(core.rsaPssVerify); }
export function useRs256Verify() { return useCryptoAction(core.rs256Verify); }
export function useRsaOaepEncrypt() { return useCryptoAction(core.rsaOaepEncrypt); }
export function useRsaOaepDecrypt() { return useCryptoAction(core.rsaOaepDecrypt); }

export function useGenerateHpkeKeyPair() { return useCryptoAction(core.generateHpkeKeyPair); }
export function useSetupHpkeSender() { return useCryptoAction(core.setupHpkeSender); }
export function useSetupHpkeRecipient() { return useCryptoAction(core.setupHpkeRecipient); }
export function useHpkeSeal() { return useCryptoAction(core.hpkeSeal); }
export function useHpkeOpen() { return useCryptoAction(core.hpkeOpen); }

export function useGenerateMlKem768KeyPair() { return useCryptoAction(core.generateMlKem768KeyPair); }
export function useMlKem768Encapsulate() { return useCryptoAction(core.mlKem768Encapsulate); }
export function useMlKem768Decapsulate() { return useCryptoAction(core.mlKem768Decapsulate); }
export function useGenerateMlDsa65KeyPair() { return useCryptoAction(core.generateMlDsa65KeyPair); }
export function useMlDsa65Sign() { return useCryptoAction(core.mlDsa65Sign); }
export function useMlDsa65Verify() { return useCryptoAction(core.mlDsa65Verify); }
export function useGenerateSlhDsaShake128sKeyPair() { return useCryptoAction(core.generateSlhDsaShake128sKeyPair); }
export function useSlhDsaShake128sSign() { return useCryptoAction(core.slhDsaShake128sSign); }
export function useSlhDsaShake128sVerify() { return useCryptoAction(core.slhDsaShake128sVerify); }
