import { useMemo, useState } from "react";
import useDigestResult from "./useDigestResult.js";

export function useFixedDigest(digest, initialMessage, outputLength) {
  const [message, setMessage] = useState(initialMessage);
  const request = useMemo(
    () => message === undefined ? undefined : () => digest(message, outputLength),
    [digest, message, outputLength],
  );
  return [useDigestResult(request), setMessage];
}
