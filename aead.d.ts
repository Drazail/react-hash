import type { ByteInput } from "./core.js";

export type AeadProfile = "AES-128-GCM" | "AES-256-GCM" | "ChaCha20-Poly1305" | "XChaCha20-Poly1305";
export const encryptWasm: typeof encrypt;
export const decryptWasm: typeof decrypt;
type RandomNonceProfile = Exclude<AeadProfile, "ChaCha20-Poly1305">;
declare const senderBrand: unique symbol;
export interface ChaCha20Sender {
  readonly [senderBrand]: true;
  exportKey(): Uint8Array;
}
export function generateKey(profile: "ChaCha20-Poly1305"): ChaCha20Sender;
export function generateKey(profile: RandomNonceProfile): Uint8Array;
export function generateKey(profile: AeadProfile): ChaCha20Sender | Uint8Array;
export function encrypt(profile: "ChaCha20-Poly1305", key: ChaCha20Sender, plaintext: ByteInput, aad?: ByteInput): Promise<Uint8Array>;
export function encrypt(profile: RandomNonceProfile, key: ByteInput, plaintext: ByteInput, aad?: ByteInput): Promise<Uint8Array>;
export function decrypt(profile: AeadProfile, key: ByteInput, packet: ByteInput, aad?: ByteInput): Promise<Uint8Array>;
