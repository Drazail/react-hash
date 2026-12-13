import { permute } from "../../dist/keccak-permutation.js";

// Gather the even bits of a 32-bit word into its low half, or scatter them back.
export function gather(word) {
  word &= 0x55555555;
  word = (word | (word >>> 1)) & 0x33333333;
  word = (word | (word >>> 2)) & 0x0f0f0f0f;
  word = (word | (word >>> 4)) & 0x00ff00ff;
  return (word | (word >>> 8)) & 0xffff;
}

export function scatter(word) {
  word &= 0xffff;
  word = (word | (word << 8)) & 0x00ff00ff;
  word = (word | (word << 4)) & 0x0f0f0f0f;
  word = (word | (word << 2)) & 0x33333333;
  return (word | (word << 1)) & 0x55555555;
}

// The C sponge stores each lane as a little-endian uint64. The portable JS
// permutation stores its even and odd bit planes as consecutive 32-bit words.
export function permuteRaw(state, scratch) {
  for (let i = 0; i < 50; i += 2) {
    const lo = state[i],
      hi = state[i + 1];
    state[i] = gather(lo) | (gather(hi) << 16);
    state[i + 1] = gather(lo >>> 1) | (gather(hi >>> 1) << 16);
  }
  permute(state, scratch);
  for (let i = 0; i < 50; i += 2) {
    const even = state[i],
      odd = state[i + 1];
    state[i] = scatter(even) | (scatter(odd) << 1);
    state[i + 1] = scatter(even >>> 16) | (scatter(odd >>> 16) << 1);
  }
}
