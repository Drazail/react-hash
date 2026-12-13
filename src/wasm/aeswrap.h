// RFC 3394 and RFC 5649. The caller owns an isolated, zeroed module arena.
static byte rot8(byte x, unsigned n) { return (x << n) | (x >> (8 - n)); }
static void aes_decrypt(byte out[16], const byte in[16], const byte *keys, int rounds) {
  byte s[16], t[16];
  for (int i = 0; i < 16; i++) s[i] = in[i] ^ keys[16 * rounds + i];
  for (int r = rounds - 1; r >= 0; r--) {
    for (int i = 0; i < 16; i++) {
      int row = i % 4, col = i / 4;
      byte x = s[4 * ((col + 4 - row) % 4) + row];
      t[i] = aes_inv(rot8(x, 1) ^ rot8(x, 3) ^ rot8(x, 6) ^ 5) ^ keys[16 * r + i];
    }
    if (!r) break;
    for (int i = 0; i < 16; i += 4) {
      byte a = t[i], b = t[i+1], c = t[i+2], d = t[i+3];
      for (int j = 0; j < 4; j++) {
        s[i+j] = aes_mul(a,14) ^ aes_mul(b,11) ^ aes_mul(c,13) ^ aes_mul(d,9);
        byte first = a; a = b; b = c; c = d; d = first;
      }
    }
  }
  memcpy(out, t, 16);
}
static void wrap_counter(byte a[8], u64 t) {
  for (int i = 7; i >= 0; i--) { a[i] ^= (byte)t; t >>= 8; }
}
// Returns the authenticated output length, or zero for invalid input.
u32 aes_wrap(u32 open, u32 padded, u32 width, u32 length) {
  if (width != 16 && width != 24 && width != 32) return 0;
  if (!length || length > 0x3ffffff0) return 0;
  if (open && (length % 8 || length < (padded ? 16u : 24u))) return 0;
  if (!open && !padded && (length < 16 || length % 8)) return 0;
  byte *key = pq_io(), *input = key + width, *out = input + length;
  u32 n = open ? length / 8 - 1 : (length + 7) / 8;
  byte *r = open ? out : out + 8;
  byte block[16], keys[240];
  int rounds = width / 4 + 6;
  aes_keys(keys, key, width);
  if (open) {
    memcpy(block, input, 8);
    memcpy(r, input + 8, 8 * n);
  } else {
    memset(block, 0xa6, 8);
    if (padded) {
      block[1] = block[2] = 0x59;
      for (int i = 0; i < 4; i++) block[7-i] = length >> (8*i);
    }
    memset(r, 0, 8 * n);
    memcpy(r, input, length);
  }
  // KWP with one semiblock is a single AES invocation without a counter.
  u32 passes = n == 1 ? 1 : 6;
  for (u32 j = 0; j < passes; j++) {
    for (u32 k = 0; k < n; k++) {
      u32 i = open ? n - 1 - k : k;
      u64 counter = (u64)(open ? 5 - j : j) * n + i + 1;
      memcpy(block + 8, r + 8*i, 8);
      if (open) {
        if (n > 1) wrap_counter(block, counter);
        aes_decrypt(block, block, keys, rounds);
      } else {
        aes_encrypt(block, block, keys, rounds);
        if (n > 1) wrap_counter(block, counter);
      }
      memcpy(r + 8*i, block + 8, 8);
    }
  }
  if (!open) { memcpy(out, block, 8); return 8 * (n + 1); }
  if (!padded) {
    u32 diff = 0;
    for (int i = 0; i < 8; i++) diff |= block[i] ^ 0xa6;
    return diff ? 0 : 8 * n;
  }
  u32 m = 0, bad = (block[0]^0xa6) | (block[1]^0x59) | (block[2]^0x59) | (block[3]^0xa6);
  for (int i = 4; i < 8; i++) m = (m << 8) | block[i];
  bad |= m <= 8 * (n-1) || m > 8*n;
  for (u32 i = 8*(n-1); i < 8*n; i++) bad |= r[i] & (0u - (i >= m));
  return bad ? 0 : m;
}
