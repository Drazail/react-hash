import { createHash, createHmac } from "node:crypto";
import { JSHash, digestBytes, hmacBytes } from "react-hash/core.js";
import legacy from "react-hash/src/Hash/lib/index.js";

test.each(["MD5", "SHA-1", "SHA-224", "SHA-256", "SHA-384", "SHA-512"])(
  "%s handles unaligned complete blocks, tails and padding boundaries", async name => {
    const native = name.replace("-", "").toLowerCase();
    const key = Uint8Array.from({ length: 151 }, (_, i) => 255 - i);
    const buffer = Uint8Array.from({ length: 8195 }, (_, i) => i * 31);
    for (const n of [0, 1, 55, 56, 63, 64, 65, 111, 112, 127, 128, 129, 255, 256, 257, 8192]) {
      const view = new DataView(buffer.buffer, 3, n);
      const bytes = buffer.subarray(3, n + 3);
      expect(Buffer.from(await digestBytes(view, name)).toString("hex"))
        .toBe(createHash(native).update(bytes).digest("hex"));
      expect(Buffer.from(await hmacBytes(view, key, "Hmac" + native.toUpperCase())).toString("hex"))
        .toBe(createHmac(native, key).update(bytes).digest("hex"));
    }
    for (const message of ["a".repeat(255), "é".repeat(256), "🌍".repeat(2048)]) {
      expect(await JSHash(message, name)).toBe(createHash(native).update(message).digest("hex"));
    }
  }
);

// PyCryptodome Keccak. Branch after one rate block plus three pending bytes.
test.each([
  [224, "2f2c0292d9f0fcf55270d81972c42bf86834848aa76cf0b2de4ea32c", "9cee10e363c782b4358cae916ef79e082b836b274681a2886dcc55bb"],
  [256, "cde9852600d201bc830a85a835c812783c9391782edc5245c3ed821fdaf4c60f", "458400d88d33c85d615be2c88158e8bb37c9fdd61be5b13047934b36d092e7b3"],
  [384, "e794a7a8e575724f2929be0a635a92cab5586f9afadd3aec1539410cb94645d7a85255d167e97f47fc26759449465c5c", "ac29c2fed31d1f2db6c9d3940ee9c601a4ff4e4c41da3fcd9c124cd59dc994f1ef9bd2c75a5fbe9f4673e1c8b6299f4a"],
  [512, "dddc132b22fbdc2089a51f681d61715c52dee0461fe5164e20088d634d8b4c84b9140a58cf1f752c89a09edefc10336def450cdba1cd2729def16ba6384bfb3c", "20d56976581656119c7f5e4bc8fb309bb9138d3f7d2d481f20eebc968e86109464764c4f4103617ce7681d3057efdf8c042587d653d16b35a0ab9b5dd8dfabc0"],
])("legacy Keccak-%i preserves its rate, output size and independent clones", (outputLength, a, b) => {
  const h = new legacy.algo.SHA3({ outputLength });
  const prefix = Uint8Array.from({ length: h.blockSize * 4 + 3 }, (_, i) => i);
  h.update(new legacy.lib.WordArray(prefix));
  const branch = h.clone();
  expect(h.finalize("end").toString()).toBe(a);
  expect(branch.finalize("other").toString()).toBe(b);
});
