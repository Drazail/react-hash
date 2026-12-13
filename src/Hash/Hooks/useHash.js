import { JSHash } from "react-hash/core.js";
import { useHashWith } from "./useHashWith.js";

export default function useHash(...args) {
  return useHashWith(JSHash, ...args);
}
