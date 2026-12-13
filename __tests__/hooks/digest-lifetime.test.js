import { act, renderHook } from "@testing-library/react";
import { useHash, useHmac } from "../../index";
import hash from "../../src/Hash/JSHash.js";
import hmac from "../../src/Hash/JSHmac.js";

jest.mock("../../src/Hash/JSHash.js", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../src/Hash/JSHmac.js", () => ({ __esModule: true, default: jest.fn() }));

function pending(mock) {
  let resolve, reject;
  mock.mockImplementationOnce(() => new Promise((yes, no) => { resolve = yes; reject = no; }));
  return { succeed: value => resolve(value), fail: error => reject(error) };
}
test.each([
  ["digest", () => useHash(), hash],
  ["tag", () => useHmac("HmacSHA256", "first", "private"), hmac],
])("%s follows the latest inputs on success and failure", async (_, hook, compute) => {
  const older = pending(compute), newer = pending(compute);
  const { result } = renderHook(hook);
  act(() => result.current[2]("second"));
  await act(async () => newer.succeed("new"));
  await act(async () => older.succeed("old"));
  expect(result.current[0]).toBe("new");
  const failed = pending(compute);
  act(() => result.current[2]("third"));
  expect(result.current[0]).toBeUndefined();
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  try {
    await act(async () => failed.fail(new Error("invalid input")));
    expect(result.current[0]).toBeUndefined();
  } finally { log.mockRestore(); }
});

test("a missing secret never starts a MAC", async () => {
  hmac.mockClear();
  const { result } = renderHook(() => useHmac(undefined, "first", undefined));
  act(() => result.current[2]("second"));
  expect(hmac).not.toHaveBeenCalled();
  const request = pending(hmac);
  act(() => result.current[3]("private"));
  expect(hmac).toHaveBeenCalledWith("second", "private", "HmacMD5");
  await act(async () => request.succeed("tag"));
  expect(result.current[0]).toBe("tag");
});
