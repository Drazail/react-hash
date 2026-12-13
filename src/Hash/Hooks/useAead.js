import { encrypt, decrypt, encryptWasm, decryptWasm, generateKey, prepareAesGcmKey } from "react-hash/aead";
import { useCryptoAction } from "./useCryptoAction.js";

export function useEncrypt() { return useCryptoAction(encrypt); }
export function useDecrypt() { return useCryptoAction(decrypt); }
export function useEncryptWasm() { return useCryptoAction(encryptWasm); }
export function useDecryptWasm() { return useCryptoAction(decryptWasm); }
export function useGenerateKey() { return useCryptoAction(generateKey); }
export function usePrepareAesGcmKey() { return useCryptoAction(prepareAesGcmKey); }
