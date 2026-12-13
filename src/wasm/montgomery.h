// Little-endian 32-bit limbs, odd moduli of up to 4096 bits.
enum { MAX_LIMBS = 128 };
typedef struct {
  int len;
  u32 m[MAX_LIMBS], r2[MAX_LIMBS], one[MAX_LIMBS], neg_inv;
} modctx;
static u32 limbs_sub(u32 *out, const u32 *a, const u32 *b, int n) {
  u64 borrow = 0;
  for (int i = 0; i < n; i++) {
    u64 v = (u64)a[i] - b[i] - borrow;
    out[i] = v;
    borrow = v >> 63;
  }
  return borrow;
}
static void select_limbs(u32 *out, const u32 *a, const u32 *b, int n, u32 bit) {
  for (int i = 0; i < n; i++)
    out[i] = a[i] ^ ((a[i] ^ b[i]) & (0u - bit));
}
static u32 equal_limbs(const u32 *a, const u32 *b, int n) {
  u32 d = 0;
  for (int i = 0; i < n; i++)
    d |= a[i] ^ b[i];
  return 1 ^ ((d | (0u - d)) >> 31);
}
static void mod_add(u32 *out, const u32 *a, const u32 *b, const modctx *c) {
  u64 carry = 0;
  u32 t[MAX_LIMBS];
  int n = c->len;
  for (int i = 0; i < n; i++) {
    carry += (u64)a[i] + b[i];
    out[i] = carry;
    carry >>= 32;
  }
  u32 borrow = limbs_sub(t, out, c->m, n);
  select_limbs(out, out, t, n, (u32)carry | (1 ^ borrow));
}
static void mod_sub(u32 *out, const u32 *a, const u32 *b, const modctx *c) {
  u32 borrow = limbs_sub(out, a, b, c->len);
  u64 carry = 0;
  for (int i = 0; i < c->len; i++) {
    carry += (u64)out[i] + (c->m[i] & (0u - borrow));
    out[i] = carry;
    carry >>= 32;
  }
}
static void mont(u32 *out, const u32 *a, const u32 *b, const modctx *c) {
  int n = c->len;
  u32 t[MAX_LIMBS + 2] = {0};
  for (int i = 0; i < n; i++) {
    u64 v = 0;
    for (int j = 0; j < n; j++) {
      v += (u64)a[j] * b[i] + t[j];
      t[j] = v;
      v >>= 32;
    }
    v += t[n];
    t[n] = v;
    t[n + 1] = v >> 32;
    u32 k = t[0] * c->neg_inv;
    v = 0;
    for (int j = 0; j < n; j++) {
      v += (u64)k * c->m[j] + t[j];
      if (j)
        t[j - 1] = v;
      v >>= 32;
    }
    v += t[n];
    t[n - 1] = v;
    t[n] = t[n + 1] + (v >> 32);
  }
  u32 reduced[MAX_LIMBS], borrow = limbs_sub(reduced, t, c->m, n);
  select_limbs(out, t, reduced, n, t[n] | (1 ^ borrow));
}
static void setup_mod(modctx *c, const u32 *m, int n) {
  memset(c, 0, sizeof(*c));
  c->len = n;
  memcpy(c->m, m, n * 4);
  u32 inv = 1;
  for (int i = 0; i < 5; i++)
    inv *= 2 - m[0] * inv;
  c->neg_inv = 0u - inv;
  c->one[0] = 1;
  for (int i = 0; i < n * 32; i++)
    mod_add(c->one, c->one, c->one, c);
  memcpy(c->r2, c->one, n * 4);
  for (int i = 0; i < n * 32; i++)
    mod_add(c->r2, c->r2, c->r2, c);
}
static void load_be(u32 *out, const byte *p, int n) {
  for (int i = 0; i < n; i++) {
    const byte *b = p + 4 * (n - 1 - i);
    out[i] = (u32)b[0] << 24 | (u32)b[1] << 16 | (u32)b[2] << 8 | b[3];
  }
}
static void save_be(byte *p, const u32 *a, int n) {
  for (int i = 0; i < n; i++)
    for (int j = 0; j < 4; j++)
      p[4 * n - 1 - i * 4 - j] = a[i] >> (j * 8);
}
static void mpow(u32 *out, const u32 *base, const byte *exp, int bytes, const modctx *c) {
  // Four-bit fixed windows. Table accesses and arithmetic counts are independent of exponent bits.
  u32 table[16][MAX_LIMBS], sel[MAX_LIMBS];
  int n = c->len;
  memcpy(table[0], c->one, 4 * n);
  memcpy(table[1], base, 4 * n);
  for (int i = 2; i < 16; i++)
    mont(table[i], table[i - 1], base, c);
  memcpy(out, c->one, n * 4);
  for (int i = 0; i < 2 * bytes; i++) {
    for (int j = 0; j < 4; j++)
      mont(out, out, out, c);
    u32 nib = (exp[i / 2] >> (i % 2 ? 0 : 4)) & 15;
    memset(sel, 0, n * 4);
    for (u32 j = 0; j < 16; j++) {
      u32 mask = 0u - ((nib ^ j) - 1 >> 31);
      for (int k = 0; k < n; k++)
        sel[k] |= table[j][k] & mask;
    }
    mont(out, out, sel, c);
  }
}
static void to_plain(u32 *out, const u32 *a, const modctx *c) {
  u32 unit[MAX_LIMBS] = {1};
  mont(out, a, unit, c);
}
static int read_residue(u32 *out, const byte *in, const modctx *c) {
  u32 t[MAX_LIMBS], tmp[MAX_LIMBS];
  load_be(t, in, c->len);
  if (!limbs_sub(tmp, t, c->m, c->len))
    return 0;
  mont(out, t, c->r2, c);
  return 1;
}
static void write_residue(byte *out, const u32 *a, const modctx *c) {
  u32 t[MAX_LIMBS];
  to_plain(t, a, c);
  save_be(out, t, c->len);
}
static void inverse_prime(u32 *out, const u32 *a, const modctx *c) {
  byte exp[MAX_LIMBS * 4];
  u32 e[MAX_LIMBS], two[MAX_LIMBS] = {2};
  limbs_sub(e, c->m, two, c->len);
  save_be(exp, e, c->len);
  mpow(out, a, exp, c->len * 4, c);
}
