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
static void aes_encrypt(byte out[16], const byte in[16], const byte round[240], int rounds) {
  byte s[16], t[16];
  for (int i = 0; i < 16; i++)
    s[i] = in[i] ^ round[i];
  for (int r = 1; r <= rounds; r++) {
    for (int i = 0; i < 16; i++) {
      int row = i % 4, col = i / 4;
      t[i] = aes_sub(s[((col + row) % 4) * 4 + row]);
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
static void ghash(byte y[16], const byte h[16], const byte *data, u32 n) {
  while (n) {
    u32 take = n < 16 ? n : 16;
    for (u32 i = 0; i < take; i++)
      y[i] ^= data[i];
    byte z[16] = {0}, v[16];
    memcpy(v, h, 16);
    for (int i = 0; i < 128; i++) {
      u32 bit = (y[i / 8] >> (7 - i % 8)) & 1, lsb = v[15] & 1;
      for (int j = 0; j < 16; j++)
        z[j] ^= v[j] & (0u - bit);
      for (int j = 15; j > 0; j--)
        v[j] = (v[j] >> 1) | (v[j - 1] << 7);
      v[0] = (v[0] >> 1) ^ (0xe1 & (0u - lsb));
    }
    memcpy(y, z, 16);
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
