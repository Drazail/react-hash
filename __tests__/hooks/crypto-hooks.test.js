import { StrictMode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  useDigestBytes, useXofBytes, useHmacBatch, useGenerateKey, usePrepareAesGcmKey, useCryptoAction,
} from "react-hash";
import { digestBytes, encodeBytes, JSHmacBatch, xofBytes } from "react-hash/core";

// Exercise the browser source, including dynamic kernels, through Jest’s Babel transform.
jest.mock("react-hash/core", () => jest.requireActual("../../core.js"));

test.each([
  [useDigestBytes, "BLAKE3", (bytes, length) => digestBytes(bytes, "BLAKE3", { outputLength: length })],
  [useXofBytes, "SHAKE128", (bytes, length) => xofBytes(bytes, "SHAKE128", length)],
])("byte digest setters update the message and output length", async (hook, algorithm, calculate) => {
  const { result } = renderHook(() => hook(algorithm, undefined, 16), { wrapper: StrictMode });
  expect(result.current[0]).toBeUndefined();
  const bytes = Uint8Array.of(1, 2, 3);
  act(() => result.current[2](bytes));
  const expected = await calculate(bytes, 16);
  await waitFor(() => expect(result.current[0]).toEqual(expected));
  act(() => result.current[3](previous => previous * 2));
  const expanded = await calculate(bytes, 32);
  await waitFor(() => expect(result.current[0]).toEqual(expanded));
  act(() => result.current[2](undefined));
  expect(result.current[0]).toBeUndefined();
});

test("action hooks return caller-owned results and preserve synchronous failures as rejections", async () => {
  const { result } = renderHook(() => ({
    batch: useHmacBatch(), generate: useGenerateKey(), prepare: usePrepareAesGcmKey(),
    encode: useCryptoAction(encodeBytes),
  }), { wrapper: StrictMode });
  const bytes = Uint8Array.of(9);
  await act(async () => {
    const key = await result.current.generate[0]("AES-128-GCM");
    const aes = await result.current.prepare[0]("AES-128-GCM", key);
    try {
      const packet = await aes.encrypt(bytes);
      expect(Array.from(await aes.decrypt(packet))).toEqual([9]);
    } finally { aes.close(); }
    expect(await result.current.batch[0](["a", "b"], "key", "HmacSHA256"))
      .toEqual(await JSHmacBatch(["a", "b"], "key", "HmacSHA256"));
    await expect(result.current.encode[0](bytes, "invalid")).rejects.toThrow();
  });
  expect(result.current.encode[2]).toBeInstanceOf(Error);
  await act(async () => { expect(await result.current.encode[0](bytes, "hex")).toBe("09"); });
  expect(result.current.encode.slice(1)).toEqual([false, null]);
});
