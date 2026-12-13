import { hash, hmac } from "react-hash/crypto-react";
import { useCryptoAction } from "./useCryptoAction.js";

export function useCryptoReactHash() { return useCryptoAction(hash); }
export function useCryptoReactHmac() { return useCryptoAction(hmac); }
