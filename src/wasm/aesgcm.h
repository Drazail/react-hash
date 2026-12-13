// FIPS 197 and SP 800-38D, 128- or 256-bit GCM key, 96-bit IV and full 128-bit tag.
// The S-box uses fixed field operations to avoid secret-indexed lookup tables.
static byte xtime(byte b) { return (b << 1) ^ (0x1b & (0u - (b >> 7))); }
static byte aes_mul(byte a, byte b) {
  byte r = 0;
  for (int i = 0; i < 8; i++) {
    r ^= a & (0u - (b & 1));
    a = xtime(a);
    b >>= 1;
  }
  return r;
}
static byte aes_inv(byte x) {
  byte a = aes_mul(x, x), b = aes_mul(a, x), c = aes_mul(b, b), d = aes_mul(c, c), e = aes_mul(d, b);
  byte f = e;
  for (int i = 0; i < 4; i++)
    f = aes_mul(f, f);
  byte y = aes_mul(aes_mul(f, d), a);
  // 240 + 12 + 2 = 254
  return y;
}
static byte aes_sub(byte x) {
  u32 t = aes_inv(x);
  return 0x63 ^ t ^ ((t << 1) | (t >> 7)) ^ ((t << 2) | (t >> 6)) ^ ((t << 3) | (t >> 5)) ^
         ((t << 4) | (t >> 4));
}
static void aes_keys(byte round[240], const byte *key, int width) {
  memcpy(round, key, width);
  byte rc = 1;
  for (int i = width; i < 16 * (width / 4 + 7); i += 4) {
    byte t[4];
    memcpy(t, round + i - 4, 4);
    if (i % width == 0) {
      byte first = t[0];
      for (int j = 0; j < 3; j++)
        t[j] = aes_sub(t[j + 1]);
      t[3] = aes_sub(first);
      t[0] ^= rc;
      rc = xtime(rc);
    } else if (width == 32 && i % width == 16) {
      for (int j = 0; j < 4; j++)
        t[j] = aes_sub(t[j]);
    }
    for (int j = 0; j < 4; j++)
      round[i + j] = round[i + j - width] ^ t[j];
  }
}
// Each bit plane holds one bit from each of the 16 state bytes. Evaluate the
// substitution using XOR and AND only. The basis is GF(16)[z]/(z²+z+8),
// with GF(16) reduced by t⁴+t+1; the AES polynomial generator maps to t*z.
typedef struct {
  u32 a, b, c, d;
} aes_gf16;
static aes_gf16 gf16_mul(aes_gf16 x, aes_gf16 y) {
  u32 c0 = x.a & y.a;
  u32 c1 = (x.a & y.b) ^ (x.b & y.a);
  u32 c2 = (x.a & y.c) ^ (x.b & y.b) ^ (x.c & y.a);
  u32 c3 = (x.a & y.d) ^ (x.b & y.c) ^ (x.c & y.b) ^ (x.d & y.a);
  u32 c4 = (x.b & y.d) ^ (x.c & y.c) ^ (x.d & y.b);
  u32 c5 = (x.c & y.d) ^ (x.d & y.c), c6 = x.d & y.d;
  return (aes_gf16){c0 ^ c4, c1 ^ c4 ^ c5, c2 ^ c5 ^ c6, c3 ^ c6};
}
static aes_gf16 gf16_inverse(aes_gf16 x) {
  // Algebraic normal form of x^14, also maps zero to zero.
  u32 a = x.a, b = x.b, c = x.c, d = x.d;
  u32 ab = a & b, ac = a & c, ad = a & d, bc = b & c, bd = b & d, cd = c & d;
  return (aes_gf16){a ^ b ^ c ^ ac ^ bc ^ (ab & c) ^ d ^ (bc & d), ab ^ ac ^ bc ^ d ^ bd ^ (ab & d),
                    ab ^ c ^ ac ^ d ^ ad ^ (ac & d), b ^ c ^ d ^ ad ^ bd ^ cd ^ (bc & d)};
}
static void aes_sub_block(byte state[16]) {
  u32 w[4], q[8];
  const u32 low = 0x01010101u, lanes = 0x0f0f0f0fu;
  __builtin_memcpy(w, state, 16);
  for (int i = 0; i < 8; i++)
    q[i] = ((w[0] >> i) & low) | (((w[1] >> i) & low) << 1) | (((w[2] >> i) & low) << 2) |
           (((w[3] >> i) & low) << 3);
  aes_gf16 x = {q[0] ^ q[5] ^ q[7], q[2], q[2] ^ q[3] ^ q[4] ^ q[5] ^ q[6] ^ q[7], q[3] ^ q[4]};
  aes_gf16 y = {q[4] ^ q[5] ^ q[6], q[1] ^ q[4] ^ q[6] ^ q[7], q[2] ^ q[3] ^ q[5] ^ q[7], q[5] ^ q[7]};
  // Norm(x+y*z) = x² + x*y + 8*y². Multiply its inverse by the conjugate.
  aes_gf16 xy = gf16_mul(x, y);
  aes_gf16 inv = gf16_inverse((aes_gf16){xy.a ^ x.a ^ x.c ^ y.c, xy.b ^ x.c ^ y.b ^ y.c ^ y.d,
                                         xy.c ^ x.b ^ x.d ^ y.b, xy.d ^ x.d ^ y.a ^ y.c ^ y.d});
  aes_gf16 lo = gf16_mul((aes_gf16){x.a ^ y.a, x.b ^ y.b, x.c ^ y.c, x.d ^ y.d}, inv);
  aes_gf16 hi = gf16_mul(y, inv);
  // Convert back to the AES basis and apply its affine transform (constant 0x63).
  q[0] = lo.a ^ lo.c ^ hi.c ^ lanes;
  q[1] = lo.a ^ lo.b ^ lo.c ^ lo.d ^ hi.a ^ hi.b ^ lanes;
  q[2] = lo.a ^ lo.d ^ hi.b ^ hi.c;
  q[3] = lo.a ^ lo.c ^ hi.b;
  q[4] = lo.a ^ lo.b ^ lo.d ^ hi.a ^ hi.b;
  q[5] = lo.b ^ lo.c ^ lo.d ^ hi.b ^ hi.c ^ hi.d ^ lanes;
  q[6] = hi.a ^ hi.c ^ hi.d ^ lanes;
  q[7] = lo.b ^ lo.c;
  for (int j = 0; j < 4; j++) {
    u32 word = 0;
    for (int i = 0; i < 8; i++)
      word |= ((q[i] >> j) & low) << i;
    w[j] = word;
  }
  __builtin_memcpy(state, w, 16);
}
static void aes_encrypt(byte out[16], const byte in[16], const byte round[240], int rounds) {
  byte s[16], t[16];
  for (int i = 0; i < 16; i++)
    s[i] = in[i] ^ round[i];
  for (int r = 1; r <= rounds; r++) {
    aes_sub_block(s);
    for (int i = 0; i < 16; i++) {
      int row = i % 4, col = i / 4;
      t[i] = s[((col + row) % 4) * 4 + row];
    }
    if (r < rounds)
      for (int j = 0; j < 16; j += 4) {
        byte a = t[j], b = t[j + 1], c = t[j + 2], d = t[j + 3], v = a ^ b ^ c ^ d;
        t[j] ^= v ^ xtime(a ^ b);
        t[j + 1] ^= v ^ xtime(b ^ c);
        t[j + 2] ^= v ^ xtime(c ^ d);
        t[j + 3] ^= v ^ xtime(d ^ a);
      }
    for (int i = 0; i < 16; i++)
      s[i] = t[i] ^ round[16 * r + i];
  }
  memcpy(out, s, 16);
}
static u32 ghash_word(const byte *p) {
  return ((u32)p[0] << 24) | ((u32)p[1] << 16) | ((u32)p[2] << 8) | p[3];
}
static void ghash(byte y[16], const byte h[16], const byte *data, u32 n) {
  while (n) {
    u32 take = n < 16 ? n : 16;
    for (u32 i = 0; i < take; i++)
      y[i] ^= data[i];
    u32 a = ghash_word(h), b = ghash_word(h + 4), c = ghash_word(h + 8), d = ghash_word(h + 12);
    u32 z[4] = {0};
    for (int i = 0; i < 16; i += 4) {
      u32 bits = ghash_word(y + i);
      for (int j = 0; j < 32; j++, bits <<= 1) {
        u32 mask = 0u - (bits >> 31), reduce = 0xe1000000u & (0u - (d & 1u));
        z[0] ^= a & mask;
        z[1] ^= b & mask;
        z[2] ^= c & mask;
        z[3] ^= d & mask;
        d = (d >> 1) | (c << 31);
        c = (c >> 1) | (b << 31);
        b = (b >> 1) | (a << 31);
        a = (a >> 1) ^ reduce;
      }
    }
    for (int i = 0; i < 16; i++)
      y[i] = z[i / 4] >> (24 - 8 * (i % 4));
    data += take;
    n -= take;
  }
}
static int gcm(u32 open, u32 na, u32 n, int width) {
  int rounds = width / 4 + 6;
  if (open && n < 16)
    return 0;
  byte *p = pq_io(), *ad = p + width + 12, *input = ad + na, *out = input + n;
  byte round[240], h[16] = {0}, y[16] = {0}, counter[16] = {0}, mask[16], lens[16] = {0};
  aes_keys(round, p, width);
  aes_encrypt(h, h, round, rounds);
  memcpy(counter, p + width, 12);
  counter[15] = 1;
  aes_encrypt(mask, counter, round, rounds);
  u32 len = open ? n - 16 : n;
  const byte *ct = open ? input : out;
  for (int pass = 0; pass < 2; pass++) {
    if ((int)open == pass) {
      for (u32 i = 0; i < len; i += 16) {
        u32 block = i / 16 + 2;
        for (int j = 0; j < 4; j++)
          counter[15 - j] = block >> (8 * j);
        byte pad[16];
        aes_encrypt(pad, counter, round, rounds);
        for (u32 j = 0; j < 16 && i + j < len; j++)
          out[i + j] = input[i + j] ^ pad[j];
      }
    } else {
      ghash(y, h, ad, na);
      ghash(y, h, ct, len);
      for (int i = 0; i < 8; i++) {
        lens[7 - i] = ((u64)na * 8) >> (8 * i);
        lens[15 - i] = ((u64)len * 8) >> (8 * i);
      }
      ghash(y, h, lens, 16);
      u32 diff = 0;
      for (int j = 0; j < 16; j++) {
        y[j] ^= mask[j];
        if (open)
          diff |= y[j] ^ input[len + j];
        else
          out[len + j] = y[j];
      }
      if (diff)
        return 0;
    }
  }
  return 1;
}

int aes_gcm(u32 open, u32 na, u32 n) { return gcm(open, na, n, 32); }
int aes128_gcm(u32 open, u32 na, u32 n) { return gcm(open, na, n, 16); }
