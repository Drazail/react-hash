// RFC 8017 RSA primitives, e=65537, moduli of 2048, 3072 or 4096 bits.
static void big_product(u32 *out, const u32 *a, int na, const u32 *b, int nb) {
  memset(out, 0, (na + nb) * 4);
  for (int i = 0; i < na; i++) {
    u64 carry = 0;
    for (int j = 0; j < nb; j++) {
      carry += (u64)a[i] * b[j] + out[i + j];
      out[i + j] = carry;
      carry >>= 32;
    }
    out[i + nb] = carry;
  }
}
static u32 mod_small(const u32 *a, int n, u32 p) {
  u64 r = 0;
  for (int i = n - 1; i >= 0; i--)
    r = ((r << 32) | a[i]) % p;
  return r;
}
static int rsa_width(int n) { return n == 64 || n == 96 || n == 128; }
static int half_width(int n) { return rsa_width(n * 2); }
// Compute e^-1 modulo phi by exact division, using only a small public divisor.
static void inv_e(u32 *out, const u32 *phi, int n) {
  u32 r = mod_small(phi, n, 65537), inv = 1, b = r;
  for (int i = 0; i < 16; i++) {
    inv = (u64)inv * b % 65537;
    b = (u64)b * b % 65537;
  }
  u32 k = 65537 - inv, limbs[MAX_LIMBS + 1];
  u64 carry = 1;
  for (int i = 0; i < n; i++) {
    carry += (u64)phi[i] * k;
    limbs[i] = carry;
    carry >>= 32;
  }
  u64 rem = carry;
  for (int i = n - 1; i >= 0; i--) {
    u64 v = (rem << 32) | limbs[i];
    out[i] = v / 65537;
    rem = v % 65537;
  }
}
int rsa_sieve(u32 n) {
  if (!half_width(n))
    return 0;
  u32 a[MAX_LIMBS];
  load_be(a, pq_io(), n);
  if ((a[n - 1] >> 30) != 3 || !(a[0] & 1) || mod_small(a, n, 65537) == 1)
    return 0;
  for (u32 d = 3; d < 1024; d += 2)
    if (!mod_small(a, n, d))
      return 0;
  return 1;
}
// Strong probable-prime test with a caller-supplied uniformly sampled witness.
int rsa_witness(u32 n) {
  if (!half_width(n))
    return 0;
  byte *p = pq_io();
  u32 m[MAX_LIMBS], d[MAX_LIMBS], base[MAX_LIMBS], one[MAX_LIMBS] = {1}, x[MAX_LIMBS];
  load_be(m, p, n);
  if (!(m[0] & 1) || m[n - 1] < 0xc0000000u)
    return 0;
  modctx c;
  setup_mod(&c, m, n);
  limbs_sub(d, m, one, n);
  u32 minus[MAX_LIMBS];
  mod_sub(minus, m, c.one, &c);
  int s = 0;
  while (!(d[0] & 1)) {
    for (u32 i = 0; i < n; i++)
      d[i] = (d[i] >> 1) | (i + 1 < n ? d[i + 1] << 31 : 0);
    s++;
  }
  if (!read_residue(base, p + 4 * n, &c) || equal_limbs(base, c.one, n) || equal_limbs(base, minus, n))
    return 2;
  u32 zero[MAX_LIMBS] = {0};
  if (equal_limbs(base, zero, n))
    return 2;
  byte exp[MAX_LIMBS * 4];
  save_be(exp, d, n);
  mpow(x, base, exp, 4 * n, &c);
  if (equal_limbs(x, c.one, n) || equal_limbs(x, minus, n))
    return 1;
  for (int i = 1; i < s; i++) {
    mont(x, x, x, &c);
    if (equal_limbs(x, minus, n))
      return 1;
  }
  return 0;
}
// P and Q are generated internally. Output n,d,dp,dq,qi as big-endian fixed-width strings.
int rsa_finish_key(u32 h) {
  if (!half_width(h))
    return 0;
  byte *io = pq_io(), *out = io + 8 * h;
  u32 p[MAX_LIMBS], q[MAX_LIMBS], a[MAX_LIMBS], b[MAX_LIMBS], m[MAX_LIMBS], d[MAX_LIMBS], phi[MAX_LIMBS],
      one[MAX_LIMBS] = {1};
  load_be(p, io, h);
  load_be(q, io + 4 * h, h);
  u32 borrow = limbs_sub(a, p, q, h);
  if (borrow)
    limbs_sub(a, q, p, h);
  u32 separated = 0;
  for (u32 i = h - 3; i < h; i++)
    separated |= a[i];
  if (!separated)
    return 0;
  big_product(m, p, h, q, h);
  save_be(out, m, 2 * h);
  limbs_sub(a, p, one, h);
  limbs_sub(b, q, one, h);
  big_product(phi, a, h, b, h);
  inv_e(d, phi, 2 * h);
  save_be(out + 8 * h, d, 2 * h);
  inv_e(d, a, h);
  save_be(out + 16 * h, d, h);
  inv_e(d, b, h);
  save_be(out + 20 * h, d, h);
  modctx c;
  setup_mod(&c, p, h);
  borrow = limbs_sub(a, q, p, h);
  select_limbs(a, a, q, h, borrow);
  mont(a, a, c.r2, &c);
  inverse_prime(b, a, &c);
  write_residue(out + 24 * h, b, &c);
  return 1;
}
static void pow_public(u32 *out, const u32 *base, const modctx *c) {
  memcpy(out, base, 4 * c->len);
  for (int i = 0; i < 16; i++)
    mont(out, out, out, c);
  mont(out, out, base, c);
}
int rsa_op(u32 n, u32 priv) {
  if (!rsa_width(n))
    return 0;
  byte *p = pq_io(), *msg = p + 4 * n, *extra = msg + 4 * n, *out = extra;
  u32 m[MAX_LIMBS], x[MAX_LIMBS], y[MAX_LIMBS];
  load_be(m, p, n);
  if (!(m[0] & 1) || !(m[n - 1] >> 31))
    return 0;
  modctx c;
  setup_mod(&c, m, n);
  if (!read_residue(x, msg, &c))
    return 0;
  if (priv) {
    int h = n / 2;
    u32 prime[MAX_LIMBS], other[MAX_LIMBS], product[MAX_LIMBS], phi[MAX_LIMBS], one[MAX_LIMBS] = {1};
    u32 blind[4], ex[MAX_LIMBS + 4], d[MAX_LIMBS];
    load_be(d, extra, n);
    load_be(prime, extra + 4 * n, h);
    load_be(other, extra + 6 * n, h);
    load_be(blind, extra + 8 * n, 4);
    big_product(product, prime, h, other, h);
    if (!equal_limbs(m, product, n))
      return 0;
    limbs_sub(prime, prime, one, h);
    limbs_sub(other, other, one, h);
    big_product(phi, prime, h, other, h);
    big_product(ex, phi, n, blind, 4);
    u64 carry = 0;
    for (u32 i = 0; i < n + 4; i++) {
      carry += (u64)ex[i] + (i < n ? d[i] : 0);
      ex[i] = carry;
      carry >>= 32;
    }
    byte exp[(MAX_LIMBS + 4) * 4];
    save_be(exp, ex, n + 4);
    mpow(y, x, exp, 4 * (n + 4), &c);
    pow_public(product, y, &c);
    if (!equal_limbs(x, product, n))
      return 0;
    out = extra + 8 * n + 16;
  } else
    pow_public(y, x, &c);
  write_residue(out, y, &c);
  return 1;
}
