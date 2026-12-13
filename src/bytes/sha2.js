// Public-key protocols use these specific SHA-2 profiles.
import { SHA256Algo } from "../Hash/lib/sha256.js";
import { SHA384Algo } from "../Hash/lib/sha384.js";
import { SHA512Algo } from "../Hash/lib/sha512.js";
import { hostHashes } from "../Hash/host.js";
import { byteView, wordBytes } from "./codecs.js";

export async function sha2Digest(input, algorithm) {
  const bytes = byteView(input);
  const native = hostHashes?.digest(bytes, algorithm);
  if (native !== undefined) return native;
  const Class = { "SHA-256": SHA256Algo, "SHA-384": SHA384Algo, "SHA-512": SHA512Algo }[algorithm];
  return wordBytes(new Class().finalize(bytes));
}
