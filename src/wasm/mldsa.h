// FIPS 204 pure ML-DSA-65. Values in the NTT domain use ordinary residues.
enum { DQ = 8380417, DG1 = 524288, DG2 = (DQ - 1) / 32, DBETA = 196, DPK = 1952, DSK = 4032, DSIG = 3309 };
typedef int32_t dp[256];
static const int d_roots[256] = {
    1,       4808194, 3765607, 3761513, 5178923, 5496691, 5234739, 5178987, 7778734, 3542485, 2682288,
    2129892, 3764867, 7375178, 557458,  7159240, 5010068, 4317364, 2663378, 6705802, 4855975, 7946292,
    676590,  7044481, 5152541, 1714295, 2453983, 1460718, 7737789, 4795319, 2815639, 2283733, 3602218,
    3182878, 2740543, 4793971, 5269599, 2101410, 3704823, 1159875, 394148,  928749,  1095468, 4874037,
    2071829, 4361428, 3241972, 2156050, 3415069, 1759347, 7562881, 4805951, 3756790, 6444618, 6663429,
    4430364, 5483103, 3192354, 556856,  3870317, 2917338, 1853806, 3345963, 1858416, 3073009, 1277625,
    5744944, 3852015, 4183372, 5157610, 5258977, 8106357, 2508980, 2028118, 1937570, 4564692, 2811291,
    5396636, 7270901, 4158088, 1528066, 482649,  1148858, 5418153, 7814814, 169688,  2462444, 5046034,
    4213992, 4892034, 1987814, 5183169, 1736313, 235407,  5130263, 3258457, 5801164, 1787943, 5989328,
    6125690, 3482206, 4197502, 7080401, 6018354, 7062739, 2461387, 3035980, 621164,  3901472, 7153756,
    2925816, 3374250, 1356448, 5604662, 2683270, 5601629, 4912752, 2312838, 7727142, 7921254, 348812,
    8052569, 1011223, 6026202, 4561790, 6458164, 6143691, 1744507, 1753,    6444997, 5720892, 6924527,
    2660408, 6600190, 8321269, 2772600, 1182243, 87208,   636927,  4415111, 4423672, 6084020, 5095502,
    4663471, 8352605, 822541,  1009365, 5926272, 6400920, 1596822, 4423473, 4620952, 6695264, 4969849,
    2678278, 4611469, 4829411, 635956,  8129971, 5925040, 4234153, 6607829, 2192938, 6653329, 2387513,
    4768667, 8111961, 5199961, 3747250, 2296099, 1239911, 4541938, 3195676, 2642980, 1254190, 8368000,
    2998219, 141835,  8291116, 2513018, 7025525, 613238,  7070156, 6161950, 7921677, 6458423, 4040196,
    4908348, 2039144, 6500539, 7561656, 6201452, 6757063, 2105286, 6006015, 6346610, 586241,  7200804,
    527981,  5637006, 6903432, 1994046, 2491325, 6987258, 507927,  7192532, 7655613, 6545891, 5346675,
    8041997, 2647994, 3009748, 5767564, 4148469, 749577,  4357667, 3980599, 2569011, 6764887, 1723229,
    1665318, 2028038, 1163598, 5011144, 3994671, 8368538, 7009900, 3020393, 3363542, 214880,  545376,
    7609976, 3105558, 7277073, 508145,  7826699, 860144,  3430436, 140244,  6866265, 6195333, 3123762,
    2358373, 6187330, 5365997, 6663603, 2926054, 7987710, 8077412, 3531229, 4405932, 4606686, 1900052,
    7598542, 1054478, 7648983};
static int d_mod(int n) {
  int v = n % DQ;
  return v + ((u32)v >> 31) * DQ;
}
#ifdef PORTABLE_JS
// Five products of residues are below 2^49 and their quotient fits in a u32.
typedef double d_acc;
static int d_remainder(d_acc v) { return (int)(v - (u32)(v / DQ) * (double)DQ); }
#else
typedef u64 d_acc;
static int d_remainder(d_acc v) { return v % DQ; }
#endif
static int d_product(int x, int y) { return d_remainder((d_acc)(u32)x * (u32)y); }
static void d_ntt(dp a, int inverse) {
  int k = inverse ? 255 : 1;
  for (int len = inverse ? 1 : 128; inverse ? len <= 128 : len >= 1; len = inverse ? len * 2 : len / 2) {
    for (int start = 0; start < 256; start += 2 * len) {
      int root = d_roots[k];
      k += inverse ? -1 : 1;
      for (int i = start; i < start + len; i++) {
        int x = a[i], y = a[i + len];
        if (inverse) {
          a[i] = (x + y) % DQ;
          a[i + len] = d_product((DQ + y - x) % DQ, root);
        } else {
          int t = d_product(y, root);
          a[i] = (x + t) % DQ;
          a[i + len] = (x + DQ - t) % DQ;
        }
      }
    }
  }
  if (inverse)
    for (int i = 0; i < 256; i++)
      a[i] = d_product(a[i], 8347681);
}
static void d_absorb_mu(byte mu[64], const byte tr[64], const byte *ctx, u32 nc, const byte *msg, u32 nm) {
  sponge s = {.rate = 136};
  byte prefix[2] = {0, (byte)nc};
  absorb_bytes(&s, tr, 64);
  absorb_bytes(&s, prefix, 2);
  absorb_bytes(&s, ctx, nc);
  absorb_bytes(&s, msg, nm);
  pad(&s, 31);
  squeeze_bytes(&s, mu, 64);
}
static void d_expand_a(dp a[6][5], const byte rho[32]) {
  for (int i = 0; i < 6; i++)
    for (int j = 0; j < 5; j++) {
      sponge s = {.rate = 168};
      byte ij[2] = {j, i};
      absorb_bytes(&s, rho, 32);
      absorb_bytes(&s, ij, 2);
      pad(&s, 31);
      for (int n = 0; n < 256;) {
        byte b[3];
        squeeze_bytes(&s, b, 3);
        int t = b[0] + 256 * b[1] + 65536 * (b[2] & 127);
        if (t < DQ)
          a[i][j][n++] = t;
      }
    }
}
static void d_eta(dp out, const byte seed[64], int nonce) {
  sponge s = {.rate = 136};
  byte le[2] = {nonce, nonce >> 8};
  absorb_bytes(&s, seed, 64);
  absorb_bytes(&s, le, 2);
  pad(&s, 31);
  for (int n = 0; n < 256;) {
    byte b;
    squeeze_bytes(&s, &b, 1);
    for (int j = 0; j < 2 && n < 256; j++, b >>= 4)
      if ((b & 15) < 9)
        out[n++] = 4 - (b & 15);
  }
}
static void d_pack(byte *out, const dp a, int bits, int upper) {
  dp b;
  for (int i = 0; i < 256; i++)
    b[i] = upper - a[i];
  pack_bits(out, b, 256, bits);
}
static void d_unpack(dp a, const byte *in, int bits, int upper) {
  unpack_bits(a, in, 256, bits);
  for (int i = 0; i < 256; i++)
    a[i] = upper - a[i];
}
static void d_forward(dp a) {
  for (int i = 0; i < 256; i++)
    a[i] = d_mod(a[i]);
  d_ntt(a, 0);
}
static void d_row(dp out, dp row[5], dp vec[5]) {
  for (int i = 0; i < 256; i++) {
    d_acc acc = 0;
    for (int j = 0; j < 5; j++)
      acc += (d_acc)(u32)row[j][i] * (u32)vec[j][i];
    out[i] = d_remainder(acc);
  }
  d_ntt(out, 1);
}
static void d_challenge(dp c, const byte hash[48]) {
  sponge s = {.rate = 136};
  absorb_bytes(&s, hash, 48);
  pad(&s, 31);
  byte signs[8];
  squeeze_bytes(&s, signs, 8);
  memset(c, 0, sizeof(dp));
  for (int i = 207; i < 256; i++) {
    byte j;
    do {
      squeeze_bytes(&s, &j, 1);
    } while (j > i);
    int bit = i - 207;
    c[i] = c[j];
    c[j] = 1 - 2 * ((signs[bit / 8] >> (bit % 8)) & 1);
  }
  d_forward(c);
}
static void d_mul(dp out, const dp a, const dp b) {
  for (int i = 0; i < 256; i++)
    out[i] = d_product(a[i], b[i]);
  d_ntt(out, 1);
}
static int d_center(int n) {
  int r = d_mod(n);
  return r - (r > DQ / 2) * DQ;
}
static int d_high(int n) { return ((d_mod(n) + DG2 - 1) / (2 * DG2)) & 15; }
static int d_small(int n, int bound) { return n > -bound && n < bound; }

void dsa_keygen(void) {
  byte *seed = pq_io(), *pk = seed + 32, *sk = pk + DPK;
  byte suffix[2] = {6, 5}, g[128];
  hash_parts(g, 128, 136, 31, seed, 32, suffix, 2);
  memcpy(pk, g, 32);
  memcpy(sk, g, 32);
  memcpy(sk + 32, g + 96, 32);
  dp a[6][5], s1[5], s2, t, low;
  d_expand_a(a, g);
  for (int j = 0; j < 5; j++) {
    d_eta(s1[j], g + 32, j);
    d_pack(sk + 128 + 128 * j, s1[j], 4, 4);
    d_forward(s1[j]);
  }
  for (int j = 0; j < 6; j++) {
    d_eta(s2, g + 32, j + 5);
    d_pack(sk + 768 + 128 * j, s2, 4, 4);
    d_row(t, a[j], s1);
    for (int i = 0; i < 256; i++) {
      int v = d_mod(t[i] + s2[i]);
      t[i] = (v + 4095) >> 13;
      low[i] = v - (t[i] << 13);
    }
    pack_bits(pk + 32 + 320 * j, t, 256, 10);
    d_pack(sk + 1536 + 416 * j, low, 13, 4096);
  }
  hash_parts(sk + 64, 64, 136, 31, pk, DPK, 0, 0);
}
int dsa_sign(u32 ctxlen, u32 msglen) {
  byte *sk = pq_io(), *rnd = sk + DSK, *ctx = rnd + 32, *msg = ctx + ctxlen, *sig = msg + msglen;
  byte mu[64], rho[64], wbytes[768], ct[48], seed[128];
  d_absorb_mu(mu, sk + 64, ctx, ctxlen, msg, msglen);
  memcpy(seed, sk + 32, 32);
  memcpy(seed + 32, rnd, 32);
  memcpy(seed + 64, mu, 64);
  hash_parts(rho, 64, 136, 31, seed, 128, 0, 0);
  dp a[6][5], s1[5], s2[6], t0[6], y[5], yn[5], w[6], high, c, z, cs;
  d_expand_a(a, sk);
  for (int j = 0; j < 11; j++) {
    int32_t *v = j < 5 ? s1[j] : s2[j - 5];
    d_unpack(v, sk + 128 + 128 * j, 4, 4);
    for (int i = 0; i < 256; i++)
      if (v[i] < -4)
        return 0;
    d_forward(v);
  }
  for (int j = 0; j < 6; j++) {
    d_unpack(t0[j], sk + 1536 + 416 * j, 13, 4096);
    d_forward(t0[j]);
  }
  for (int nonce = 0; nonce <= 65531; nonce += 5) {
    for (int j = 0; j < 5; j++) {
      byte le[2] = {nonce + j, (nonce + j) >> 8}, b[640];
      hash_parts(b, 640, 136, 31, rho, 64, le, 2);
      d_unpack(y[j], b, 20, DG1);
      memcpy(yn[j], y[j], sizeof(dp));
      d_forward(yn[j]);
    }
    for (int j = 0; j < 6; j++) {
      d_row(w[j], a[j], yn);
      for (int i = 0; i < 256; i++)
        high[i] = d_high(w[j][i]);
      pack_bits(wbytes + 128 * j, high, 256, 4);
    }
    hash_parts(ct, 48, 136, 31, mu, 64, wbytes, 768);
    d_challenge(c, ct);
    int bad = 0;
    for (int j = 0; j < 5; j++) {
      d_mul(cs, c, s1[j]);
      for (int i = 0; i < 256; i++) {
        z[i] = d_center(y[j][i] + cs[i]);
        bad |= !d_small(z[i], DG1 - DBETA);
      }
      d_pack(sig + 48 + 640 * j, z, 20, DG1);
    }
    if (bad)
      continue;
    int hints = 0;
    byte *hint = sig + 3248;
    memset(hint, 0, 61);
    for (int j = 0; j < 6; j++) {
      dp ct0;
      d_mul(cs, c, s2[j]);
      d_mul(ct0, c, t0[j]);
      for (int i = 0; i < 256; i++) {
        int r = d_mod(w[j][i] - cs[i]), h = d_high(r), low = d_center(r - 2 * DG2 * h), t = d_center(ct0[i]);
        bad |= !d_small(low, DG2 - DBETA) || !d_small(t, DG2);
        if (d_high(r + t) != h) {
          if (hints < 55)
            hint[hints] = (byte)i;
          hints++;
        }
      }
      hint[55 + j] = (byte)hints;
    }
    if (bad || hints > 55)
      continue;
    memcpy(sig, ct, 48);
    return 1;
  }
  return 0;
}
void dsa_verify(u32 ctxlen, u32 msglen) {
  byte *pk = pq_io(), *sig = pk + DPK, *ctx = sig + DSIG, *msg = ctx + ctxlen, *result = msg + msglen;
  *result = 0;
  byte tr[64], mu[64], wbytes[768], challenge[48], *hint = sig + 3248;
  hash_parts(tr, 64, 136, 31, pk, DPK, 0, 0);
  d_absorb_mu(mu, tr, ctx, ctxlen, msg, msglen);
  dp a[6][5], z[5], c, w, t;
  d_expand_a(a, pk);
  d_challenge(c, sig);
  for (int j = 0; j < 5; j++) {
    d_unpack(z[j], sig + 48 + 640 * j, 20, DG1);
    for (int i = 0; i < 256; i++)
      if (!d_small(z[j][i], DG1 - DBETA))
        return;
    d_forward(z[j]);
  }
  int pos = 0;
  for (int j = 0; j < 6; j++) {
    int end = hint[55 + j];
    if (end < pos || end > 55)
      return;
    for (int n = pos + 1; n < end; n++)
      if (hint[n] <= hint[n - 1])
        return;
    d_row(w, a[j], z);
    unpack_bits(t, pk + 32 + 320 * j, 256, 10);
    for (int i = 0; i < 256; i++)
      t[i] = (t[i] << 13) % DQ;
    d_forward(t);
    d_mul(t, t, c);
    for (int i = 0; i < 256; i++) {
      int r = d_mod(w[i] - t[i]), h = d_high(r);
      if (pos < end && hint[pos] == i) {
        h = (h + (d_center(r - 2 * DG2 * h) > 0 ? 1 : 15)) & 15;
        pos++;
      }
      w[i] = h;
    }
    pack_bits(wbytes + 128 * j, w, 256, 4);
  }
  for (; pos < 55; pos++)
    if (hint[pos])
      return;
  hash_parts(challenge, 48, 136, 31, mu, 64, wbytes, 768);
  u32 diff = 0;
  for (int i = 0; i < 48; i++)
    diff |= challenge[i] ^ sig[i];
  *result = diff == 0;
}
