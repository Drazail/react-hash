import { authenticateSegment } from "react-hash/dist/cipher-rounds.js";

const radix = 1n << 22n;
const prime = (1n << 130n) - 5n;
const clamp = 0x0ffffffc0ffffffc0ffffffc0fffffffn;

function limbs(n) {
  return Float64Array.from({ length: 6 }, (_, i) => Number((n >> BigInt(22*i)) % radix));
}

test("Poly1305 limb multiplication matches exact arithmetic at carry and padding boundaries", () => {
  for (const multiplier of [0n, 1n, clamp, clamp - 1n, 0x0123456789abcdef0123456789abcdefn & clamp]) {
    for (const start of [0n, radix - 1n, prime - 2n, prime - 1n]) {
      const state = limbs(start), key = limbs(multiplier);
      let expected = start;
      for (const size of [0, 1, 15, 16, 17, 129, 4096]) {
        const segment = Uint8Array.from({ length: size }, (_, i) => i % 32 ? 255 : i);
        authenticateSegment(state, key, segment);
        for (let offset = 0; offset < size; offset += 16) {
          let block = 1n << 128n;
          for (let i = 0; i < Math.min(16, size-offset); i++) {
            block += BigInt(segment[offset+i]) << BigInt(8*i);
          }
          expected = ((expected + block) * multiplier) % prime;
        }
        let observed = 0n;
        for (let i = 5; i >= 0; i--) observed = observed * radix + BigInt(state[i]);
        expect(observed % prime).toBe(expected);
      }
    }
  }
});
