import { pqFunctions } from "../src/bytes/pq.js";
import * as codecs from "../src/bytes/codecs.js";

test("rejects excessive aggregate workspace before copying any input or loading a kernel", async () => {
  const factory = jest.fn();
  const api = pqFunctions(factory);
  const message = new Uint8Array(1), publicKey = new Uint8Array(1952), signature = new Uint8Array(3309);
  const view = codecs.byteView;
  // Model the advertised view length without reserving gigabytes.
  const snapshot = jest.fn();
  const inputs = new Map([
    [message, { length: 0x7ff00000 - 1, slice: snapshot }],
    [publicKey, { length: publicKey.length, slice: snapshot }],
    [signature, { length: signature.length, slice: snapshot }],
  ]);
  const spy = jest.spyOn(codecs, "byteView").mockImplementation(value => inputs.get(value) || view(value));
  try {
    await expect(api.mlDsa65Verify(publicKey, message, signature)).rejects.toThrow("capacity");
    expect(snapshot).not.toHaveBeenCalled();
    expect(factory).not.toHaveBeenCalled();
  } finally { spy.mockRestore(); }
});
