import { useMemo, useState } from "react";
import useDigestResult from "./useDigestResult.js";
export function useHashWith(hashString,
  hashAlgo = "MD5",
  initialMessage = "hello World"
) {
  const [Algo, setAlgo] = useState(hashAlgo);
  const [message, setMessage] = useState(initialMessage);
  const request = useMemo(() => () => hashString(message, Algo), [hashString, message, Algo]);
  const hashed = useDigestResult(request);
  return [hashed, setAlgo, setMessage];
}
