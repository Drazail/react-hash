import { useMemo, useState } from "react";
import useDigestResult from "./useDigestResult.js";
export function useHmacWith(hmacString,
  hmacAlgo = "HmacMD5",
  initialMessage = "hello World",
  initialSecret
) {
  const [Algo, setAlgo] = useState(hmacAlgo);
  const [message, setMessage] = useState(initialMessage);
  const [secret, setSecret] = useState(initialSecret);
  const request = useMemo(
    () => secret === undefined ? undefined : () => hmacString(message, secret, Algo),
    [hmacString, message, secret, Algo]
  );
  const hmaced = useDigestResult(request);
  return [hmaced, setAlgo, setMessage, setSecret];
}
