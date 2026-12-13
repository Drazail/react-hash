import { CONSTANTS, JSHash, JSHmac } from "react-hash/core";
import { HmacSHA256s, SHA256Hashes, TestStrings } from "./C.js";

jest.mock("react", () => {
  throw new Error("The core entry point loaded React");
});

test("the core entry point exposes hashing and HMAC without loading React", async () => {
  const message = TestStrings[0];
  await expect(JSHash(message, CONSTANTS.HashAlgorithms.sha256)).resolves.toBe(
    SHA256Hashes[0]
  );
  await expect(
    JSHmac(message, "SecretKey", CONSTANTS.HmacAlgorithms.HmacSHA256)
  ).resolves.toBe(HmacSHA256s[0]);
});
