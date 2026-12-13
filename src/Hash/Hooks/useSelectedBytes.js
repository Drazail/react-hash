import { useMemo, useState } from "react";
import useDigestResult from "./useDigestResult.js";

export function useSelectedBytes(compute, initialAlgorithm, initialMessage, initialLength) {
  const [algorithm, setAlgorithm] = useState(initialAlgorithm);
  const [message, setMessage] = useState(initialMessage);
  const [length, setLength] = useState(initialLength);
  const request = useMemo(
    () => message === undefined ? undefined : () => compute(message, algorithm, length),
    [compute, message, algorithm, length]
  );
  return [useDigestResult(request), setAlgorithm, setMessage, setLength];
}
