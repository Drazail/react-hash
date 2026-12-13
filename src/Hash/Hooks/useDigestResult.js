import { useEffect, useState } from "react";

// Match the rendered result to its request, including the render before effect cleanup.
export default function useDigestResult(request) {
  const [result, setResult] = useState();
  useEffect(() => {
    let active = true;
    setResult(undefined);
    if (request) {
      request().then(
        value => { if (active) setResult({ request, value }); },
        error => { if (active) console.error(error); }
      );
    }
    return () => { active = false; };
  }, [request]);
  return result?.request === request ? result?.value : undefined;
}
