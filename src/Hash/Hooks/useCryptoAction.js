import { useCallback, useEffect, useRef, useState } from "react";

export function useCryptoAction(operation) {
  const [state, setState] = useState({ pending: false, error: null });
  const mounted = useRef(true);
  const latest = useRef(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      latest.current = null;
    };
  }, []);

  const run = useCallback(async (...args) => {
    if (!mounted.current) throw new Error("Crypto action called after unmount");
    const call = {};
    latest.current = call;
    setState({ pending: true, error: null });
    try {
      const result = await operation(...args);
      if (mounted.current && latest.current === call) setState({ pending: false, error: null });
      return result;
    } catch (error) {
      if (mounted.current && latest.current === call) setState({ pending: false, error });
      throw error;
    }
  }, [operation]);
  return [run, state.pending, state.error];
}
