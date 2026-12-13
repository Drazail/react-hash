import { digestBytes, xofBytes } from "react-hash/core";
import { useSelectedBytes } from "./useSelectedBytes.js";

function digest(message, algorithm, length) {
  return length === undefined
    ? digestBytes(message, algorithm)
    : digestBytes(message, algorithm, { outputLength: length });
}

export function useDigestBytes(initialAlgorithm = "SHA-256", initialMessage, initialOutputLength) {
  return useSelectedBytes(digest, initialAlgorithm, initialMessage, initialOutputLength);
}

export function useXofBytes(initialAlgorithm = "SHAKE256", initialMessage, initialOutputLength = 32) {
  return useSelectedBytes(xofBytes, initialAlgorithm, initialMessage, initialOutputLength);
}
