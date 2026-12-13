export interface WordArray {
  words: number[];
  sigBytes: number;
  toString(encoder?: Encoder): string;
}
export interface Encoder {
  stringify(value: WordArray): string;
  parse(text: string): WordArray;
}
export type Message = string | WordArray;
export type Digest = (message: Message) => WordArray;
export type Mac = (message: Message, key: Message) => WordArray;
export const HashAlgorithms: Record<
  "MD5" | "SHA1" | "SHA224" | "SHA256" | "SHA384" | "SHA512" | "SHA3" | "RIPEMD160",
  Digest
>;
export const HmacAlgorithms: Record<
  | "HmacMD5"
  | "HmacSHA1"
  | "HmacSHA224"
  | "HmacSHA256"
  | "HmacSHA384"
  | "HmacSHA512"
  | "HmacSHA3"
  | "HmacRIPEMD160",
  Mac
>;
export const Encoders: Record<"Base64" | "latin1" | "hex" | "utf8" | "utf16", Encoder>;
export function hash(message?: Message, algorithm?: Digest, encoder?: Encoder): Promise<string>;
export function hmac(message: Message, secret: Message, algorithm?: Mac, encoder?: Encoder): Promise<string>;
