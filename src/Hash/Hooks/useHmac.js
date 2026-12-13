import { JSHmac } from "react-hash/core.js";
import { useHmacWith } from "./useHmacWith.js";

export default function useHmac(...args) {
  return useHmacWith(JSHmac, ...args);
}
