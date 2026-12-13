import { CONSTANTS } from "./core.js";

export * from "./core.js";
export function useEncrypt(): [encrypt: typeof import("./aead.js").encrypt, pending: boolean, error: unknown];
export function useDecrypt(): [decrypt: typeof import("./aead.js").decrypt, pending: boolean, error: unknown];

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

type HmacResult = [
  tag: string | undefined,
  setAlgorithm: StringSetter,
  setMessage: StringSetter,
  setSecret: StringSetter
];

export function useHmac(
  hmacAlgo: HmacAlgorithm | undefined,
  initialMessage: string | undefined,
  initialSecret: string
): HmacResult;

/** @deprecated Pass a secret as the third argument. The next major release will require it. */
export function useHmac(
  hmacAlgo?: HmacAlgorithm,
  initialMessage?: string,
  initialSecret?: string
): HmacResult;
