// FIPS 203 ML-KEM-768. Polynomials are kept in the ordinary residue representation.
enum { KQ = 3329, EK = 1184, DK = 2400, CT = 1088 };
typedef int32_t kp[256];
static const int roots[128] = {
    1,    1729, 2580, 3289, 2642, 630,  1897, 848,  1062, 1919, 193,  797,  2786, 3260, 569,  1746,
    296,  2447, 1339, 1476, 3046, 56,   2240, 1333, 1426, 2094, 535,  2882, 2393, 2879, 1974, 821,
    289,  331,  3253, 1756, 1197, 2304, 2277, 2055, 650,  1977, 2513, 632,  2865, 33,   1320, 1915,
    2319, 1435, 807,  452,  1438, 2868, 1534, 2402, 2647, 2617, 1481, 648,  2474, 3110, 1227, 910,
    17,   2761, 583,  2649, 1637, 723,  2288, 1100, 1409, 2662, 3281, 233,  756,  2156, 3015, 3050,
    1703, 1651, 2789, 1789, 1847, 952,  1461, 2687, 939,  2308, 2437, 2388, 733,  2337, 268,  641,
    1584, 2298, 2037, 3220, 375,  2549, 2090, 1645, 1063, 319,  2773, 757,  2099, 561,  2466, 2594,
    2804, 1092, 403,  1026, 1143, 2150, 2775, 886,  1722, 1212, 1874, 1029, 2110, 2935, 885,  2154};
// Using floor(2^32/q) as a scaled reciprocal underestimates the quotient by at most one.
// The residual is in [0, 2q); its unsigned borrow supplies the correction.
static u32 k_quotient(u32 x) {
  const u32 reciprocal = 1290167u;
  u32 estimate = ((u64)x * reciprocal) >> 32;
  u32 residual = x - estimate * KQ;
  return estimate + (((KQ - 1u) - residual) >> 31);
}
static u32 k_reduce(u32 x) { return x - k_quotient(x) * KQ; }

static void k_ntt(kp a, int inverse) {
  int k = inverse ? 127 : 1;
  for (int len = inverse ? 2 : 128; inverse ? len <= 128 : len >= 2; len = inverse ? len * 2 : len >> 1) {
    for (int start = 0; start < 256; start += 2 * len) {
      int root = roots[k];
      k += inverse ? -1 : 1;
      for (int j = start; j < start + len; j++) {
        int x = a[j], y = a[j + len];
        if (inverse) {
          a[j] = k_reduce(x + y);
          a[j + len] = k_reduce((KQ + y - x) * root);
        } else {
          int t = k_reduce(y * root);
          a[j] = k_reduce(x + t);
          a[j + len] = k_reduce(x + KQ - t);
        }
      }
    }
  }
  if (inverse)
    for (int i = 0; i < 256; i++)
      a[i] = k_reduce(a[i] * 3303);
}
static void k_acc(kp dst, const kp a, const kp b) {
  for (int i = 0; i < 256; i += 2) {
    int gamma = roots[64 + i / 4];
    if (i & 2)
      gamma = KQ - gamma;
    int hi = k_reduce(a[i + 1] * b[i + 1]);
    dst[i] = k_reduce(dst[i] + a[i] * b[i] + hi * gamma);
    dst[i + 1] = k_reduce(dst[i + 1] + a[i] * b[i + 1] + a[i + 1] * b[i]);
  }
}
static void k_matrix(kp out, const byte rho[32], byte col, byte row) {
  sponge s = {.rate = 168};
  byte ij[2] = {col, row};
  absorb_bytes(&s, rho, 32);
  absorb_bytes(&s, ij, 2);
  pad(&s, 31);
  for (int n = 0; n < 256;) {
    byte b[3];
    squeeze_bytes(&s, b, 3);
    int lo = b[0] + 256 * (b[1] & 15), hi = b[1] / 16 + 16 * b[2];
    if (lo < KQ)
      out[n++] = lo;
    if (hi < KQ && n < 256)
      out[n++] = hi;
  }
}
static void k_noise(kp out, const byte seed[32], byte nonce) {
  byte b[128];
  hash_parts(b, 128, 136, 31, seed, 32, &nonce, 1);
  for (int i = 0; i < 256; i++) {
    int t = (b[i / 2] >> (4 * (i % 2))) & 15;
    out[i] = k_reduce(KQ + (t & 1) + ((t >> 1) & 1) - ((t >> 2) & 1) - (t >> 3));
  }
}
static void k_compress(byte *out, kp a, int bits) {
  int32_t v[256];
  for (int i = 0; i < 256; i++)
    v[i] = k_quotient(((u32)a[i] << bits) + KQ / 2);
  pack_bits(out, v, 256, bits);
}
static void k_decompress(kp out, const byte *input, int bits) {
  unpack_bits(out, input, 256, bits);
  for (int i = 0; i < 256; i++)
    out[i] = (out[i] * KQ + (1 << (bits - 1))) >> bits;
}
static void k_keygen(byte *ek, byte *dk, const byte seed[64]) {
  byte g[64], k = 3;
  hash_parts(g, 64, 72, 6, seed, 32, &k, 1);
  kp secret[3], a, e, t;
  for (int j = 0; j < 3; j++) {
    k_noise(secret[j], g + 32, j);
    k_ntt(secret[j], 0);
    pack_bits(dk + 384 * j, secret[j], 256, 12);
  }
  for (int i = 0; i < 3; i++) {
    k_noise(e, g + 32, i + 3);
    k_ntt(e, 0);
    memcpy(t, e, sizeof(t));
    for (int j = 0; j < 3; j++) {
      k_matrix(a, g, j, i);
      k_acc(t, a, secret[j]);
    }
    pack_bits(ek + 384 * i, t, 256, 12);
  }
  memcpy(ek + 1152, g, 32);
  memcpy(dk + 1152, ek, EK);
  hash_parts(dk + 2336, 32, 136, 6, ek, EK, 0, 0);
  memcpy(dk + 2368, seed + 32, 32);
}
static int k_encrypt(byte *ct, const byte *ek, const byte msg[32], const byte coins[32]) {
  kp r[3], a, u, e, v = {0};
  int invalid = 0;
  for (int i = 0; i < 3; i++) {
    k_noise(r[i], coins, i);
    k_ntt(r[i], 0);
  }
  for (int i = 0; i < 3; i++) {
    memset(u, 0, sizeof(u));
    for (int j = 0; j < 3; j++) {
      k_matrix(a, ek + 1152, i, j);
      k_acc(u, a, r[j]);
    }
    k_ntt(u, 1);
    k_noise(e, coins, i + 3);
    for (int j = 0; j < 256; j++)
      u[j] = k_reduce(u[j] + e[j]);
    k_compress(ct + i * 320, u, 10);
    unpack_bits(a, ek + 384 * i, 256, 12);
    for (int j = 0; j < 256; j++)
      invalid |= a[j] >= KQ;
    k_acc(v, a, r[i]);
  }
  k_ntt(v, 1);
  k_noise(e, coins, 6);
  k_decompress(a, msg, 1);
  for (int i = 0; i < 256; i++)
    v[i] = k_reduce(v[i] + e[i] + a[i]);
  k_compress(ct + 960, v, 4);
  return !invalid;
}
static void k_decrypt(byte msg[32], const byte *dk, const byte *ct) {
  kp u, s, v, acc = {0};
  for (int i = 0; i < 3; i++) {
    k_decompress(u, ct + 320 * i, 10);
    k_ntt(u, 0);
    unpack_bits(s, dk + 384 * i, 256, 12);
    k_acc(acc, s, u);
  }
  k_ntt(acc, 1);
  k_decompress(v, ct + 960, 4);
  for (int i = 0; i < 256; i++)
    v[i] = k_reduce(KQ + v[i] - acc[i]);
  k_compress(msg, v, 1);
}
// Layout follows the input then output order in the JS adapter.
void kem_keygen(void) {
  byte *p = pq_io();
  k_keygen(p + 64, p + 64 + EK, p);
}
int kem_encap(void) {
  byte *p = pq_io(), *m = p + EK, *ct = m + 32, *key = ct + CT, h[32], g[64];
  hash_parts(h, 32, 136, 6, p, EK, 0, 0);
  hash_parts(g, 64, 72, 6, m, 32, h, 32);
  memcpy(key, g, 32);
  return k_encrypt(ct, p, m, g + 32);
}
int kem_decap(void) {
  byte *p = pq_io(), *ct = p + DK, *key = ct + CT, h[32], m[32], g[64], check[CT];
  hash_parts(h, 32, 136, 6, p + 1152, EK, 0, 0);
  u32 diff = 0;
  for (int i = 0; i < 32; i++)
    diff |= h[i] ^ p[2336 + i];
  if (diff)
    return 0;
  k_decrypt(m, p, ct);
  hash_parts(g, 64, 72, 6, m, 32, h, 32);
  if (!k_encrypt(check, p + 1152, m, g + 32))
    return 0;
  hash_parts(key, 32, 136, 31, p + 2368, 32, ct, CT);
  for (int i = 0; i < CT; i++)
    diff |= ct[i] ^ check[i];
  u32 good = (diff - 1) >> 31;
  for (int i = 0; i < 32; i++)
    key[i] ^= (key[i] ^ g[i]) & (0u - good);
  return 1;
}
