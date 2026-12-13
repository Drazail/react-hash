import { act, renderHook, waitFor } from "@testing-library/react";
import { useSha256 } from "react-hash/hooks/sha256";
import { sha256 } from "react-hash/sha256";
import { useShake128 } from "react-hash/hooks/shake128";
import { useHmacSha256 } from "react-hash/hooks/hmac-sha256";
import { useEncodeBytes } from "react-hash/hooks/useEncodeBytes";
import { hmacSha256 } from "react-hash/hmac-sha256";

test("fixed digest hooks follow message setters and XOF length changes", async () => {
  const message = Uint8Array.of(97, 98, 99);
  const digest = renderHook(() => useSha256());
  expect(digest.result.current[0]).toBeUndefined();
  act(() => digest.result.current[1](message));
  const expected = await sha256(message);
  await waitFor(() => expect(digest.result.current[0]).toEqual(expected));
  act(() => digest.result.current[1](undefined));
  expect(digest.result.current[0]).toBeUndefined();
  const xof = renderHook(({ length }) => useShake128(message, length), { initialProps: { length: 7 } });
  await waitFor(() => expect(xof.result.current[0]).toHaveLength(7));
  xof.rerender({ length: 17 });
  await waitFor(() => expect(xof.result.current[0]).toHaveLength(17));
});

test("algorithm action hooks and individual existing hook imports retain their contracts", async () => {
  const message = Uint8Array.of(1), key = Uint8Array.of(2);
  const { result } = renderHook(() => [useHmacSha256(), useEncodeBytes()]);
  const run = result.current[0][0];
  expect(result.current[0].slice(1)).toEqual([false, null]);
  await act(async () => {
    expect(await run(message, key)).toEqual(await hmacSha256(message, key));
    expect(await result.current[1][0](message, "hex")).toBe("01");
  });
  expect(result.current[0][0]).toBe(run);
});
