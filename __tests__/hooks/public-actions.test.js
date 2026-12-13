import { StrictMode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import * as root from "react-hash";
import * as wasmHooks from "react-hash/hooks/wasm";
import * as core from "react-hash/core";
import * as portableCore from "react-hash/core.js";
import * as wasmCore from "react-hash/core/wasm";
import * as aead from "react-hash/aead";
import * as legacy from "react-hash/crypto-react";

// Check dispatch independently of each primitive's own vector tests.
function mockOperations(moduleName) {
  return Object.fromEntries(Object.entries(jest.requireActual(moduleName)).map(([name, value]) =>
    [name, typeof value === "function" ? jest.fn() : value]
  ));
}
jest.mock("react-hash/core", () => mockOperations("react-hash/core"));
jest.mock("react-hash/core.js", () => mockOperations("react-hash/core.js"));
jest.mock("react-hash/core/wasm", () => mockOperations("react-hash/core/wasm"));
jest.mock("react-hash/aead", () => mockOperations("react-hash/aead"));
jest.mock("react-hash/crypto-react", () => mockOperations("react-hash/crypto-react"));

const hookName = name => "use" + name[0].toUpperCase() + name.slice(1);
for (const [label, hooks, provider] of [["root", root, core], ["wasm", wasmHooks, wasmCore]]) {
  describe(label, () => {
    const reactive = { JSHash: "useHash", JSHmac: "useHmac", digestBytes: "useDigestBytes", xofBytes: "useXofBytes" };
    const actions = [];
    for (const [name, operation] of Object.entries(provider)) {
      if (typeof operation !== "function" || name in reactive) continue;
      actions.push([name === "JSHmacBatch" ? "useHmacBatch" : hookName(name), operation]);
    }
    for (const name of Object.keys(aead)) {
      if (typeof aead[name] !== "function") continue;
      const target = label === "wasm" && ["encrypt", "decrypt"].includes(name) ? name + "Wasm" : name;
      actions.push([hookName(name), aead[target]]);
    }
    for (const name of Object.keys(legacy)) {
      if (typeof legacy[name] === "function")
        actions.push(["useCryptoReact" + name[0].toUpperCase() + name.slice(1), legacy[name]]);
    }

    test.each(actions)("%s forwards arguments and results only when invoked", async (name, operation) => {
      operation.mockReset();
      const { result, rerender } = renderHook(() => hooks[name](), { wrapper: StrictMode });
      const [run] = result.current;
      rerender();
      expect(result.current).toEqual([run, false, null]);
      expect(operation).not.toHaveBeenCalled();
      const input = new Uint8Array([5]), options = {}, output = {};
      operation.mockReturnValueOnce(output);
      await act(async () => { expect(await run(input, options)).toBe(output); });
      expect(operation.mock.calls).toEqual([[input, options]]);
      expect(result.current).toEqual([run, false, null]);
    });

    test.each(Object.entries(reactive))("%s follows the selected backend", async (name, hook) => {
      const operation = label === "root" && name.startsWith("JS") ? portableCore[name] : provider[name];
      operation.mockReset();
      const value = name.startsWith("JS") ? "digest" : Uint8Array.of(7);
      operation.mockResolvedValue(value);
      const { result } = renderHook(() => hooks[hook]("algorithm", "input", ...(name === "JSHmac" ? ["key"] : [])));
      await waitFor(() => expect(result.current[0]).toBe(value));
      expect(operation).toHaveBeenCalled();
    });
  });
}
