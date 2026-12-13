import { StrictMode } from "react";
import { act, renderHook } from "@testing-library/react";
import { useEncrypt, useDecrypt } from "react-hash";
import { encrypt, decrypt, generateKey } from "react-hash/aead";

jest.mock("react-hash/aead", () => {
  const real = jest.requireActual("react-hash/aead");
  return { ...real, encrypt: jest.fn(real.encrypt), decrypt: jest.fn(real.decrypt) };
});

test.each([[useEncrypt, encrypt], [useDecrypt, decrypt]])(
  "actions run only on demand and the latest invocation owns displayed state", async (hook, operation) => {
    operation.mockClear();
    const { result, rerender, unmount } = renderHook(hook, { wrapper: StrictMode });
    const [run] = result.current;
    rerender();
    expect(result.current).toEqual([run, false, null]);
    expect(operation).toHaveBeenCalledTimes(0);

    let finishFirst, failSecond;
    operation.mockImplementationOnce(() => new Promise(resolve => { finishFirst = resolve; }));
    operation.mockImplementationOnce(() => new Promise((_, reject) => { failSecond = reject; }));
    let first, second;
    act(() => { first = run(); second = run(); });
    expect(result.current[1]).toBe(true);
    const error = new Error("authentication failed");
    await act(async () => {
      failSecond(error);
      await expect(second).rejects.toBe(error);
    });
    await act(async () => {
      finishFirst(1);
      await expect(first).resolves.toBe(1);
    });
    expect(result.current).toEqual([run, false, error]);

    let failOlder, finishRetry;
    operation.mockImplementationOnce(() => new Promise((_, reject) => { failOlder = reject; }));
    operation.mockImplementationOnce(() => new Promise(resolve => { finishRetry = resolve; }));
    act(() => { first = run(); second = run(); });
    await act(async () => {
      failOlder(error);
      await expect(first).rejects.toBe(error);
    });
    expect(result.current).toEqual([run, true, null]);
    unmount();
    finishRetry(2);
    await expect(second).resolves.toBe(2);
    await expect(run()).rejects.toThrow(/unmount/);
  }
);

test.each(["AES-128-GCM", "AES-256-GCM"])("explicit %s actions exchange an authenticated packet", async profile => {
  const { result } = renderHook(() => [useEncrypt(), useDecrypt()], { wrapper: StrictMode });
  const key = generateKey(profile);
  await act(async () => {
    const bytes = Uint8Array.of(42);
    const packet = await result.current[0][0](profile, key, bytes);
    expect(Array.from(await result.current[1][0](profile, key, packet))).toEqual([42]);
  });
  expect(result.current.map(action => action.slice(1))).toEqual([[false, null], [false, null]]);
});
