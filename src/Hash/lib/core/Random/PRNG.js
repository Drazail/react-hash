import { randomBytes } from "../../../../bytes/random.js";

// Uniform integer in [min, max). Keep at most 53 significant bits.
export default function randrange(min, max) {
  const range = max - min;
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) ||
      !Number.isSafeInteger(range) || range < 1) {
    throw new RangeError("Expected safe integer bounds and a positive safe integer range");
  }
  if (range === 1) return min;

  let bits = 0;
  while (2 ** bits < range) bits++;
  const length = Math.ceil(bits / 8);
  const firstMask = 255 >>> (8 * length - bits);
  for (;;) {
    const bytes = randomBytes(length);
    let value = bytes[0] & firstMask;
    for (let i = 1; i < length; i++) value = value * 256 + bytes[i];
    if (value < range) return min + value;
  }
}
