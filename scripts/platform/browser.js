import React from "react";
import { createRoot } from "react-dom/client";
import { Probe } from "./shared";

const mode = location.search.slice(1);
if (mode === "fallback") Object.defineProperty(globalThis, "WebAssembly", { value: undefined, configurable: true });
function report(result) {
  window.platformResult = { ...result, userAgent: navigator.userAgent, mode };
}
if (!globalThis.crypto?.getRandomValues || (mode === "wasm" && !globalThis.WebAssembly)) {
  report({ ok: false, error: "Missing browser capability" });
} else {
  createRoot(document.getElementById("root")).render(React.createElement(Probe, { report }));
}
