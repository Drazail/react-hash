// RFC 7748 and RFC 8032. Field elements use 17 little-endian radix-2^15 limbs.
typedef struct {
  u32 x[17];
} fe;
static const fe one = {{1}},
                ed_d = {{30883, 9906, 14120, 12122, 2743, 10299, 4944, 14341, 6144, 29649, 26077, 14851,
                         14540, 32718, 2779, 13943, 20995}},
                sqrt_m1 = {{8368, 5149, 27805, 10096, 18316, 9724, 427, 8588, 10031, 30639, 25847, 26628,
                            12980, 15329, 5104, 4672, 11139}};
static const byte order[32] = {237, 211, 245, 92, 26, 99, 18, 88, 214, 156, 247, 162, 222, 249, 222, 20,
                               0,   0,   0,   0,  0,  0,  0,  0,  0,   0,   0,   0,   0,   0,   0,   16};
// After folding by 19 an accumulator stays below 2^39, exactly representable
// by a JS Number. Portable builds avoid emulated i64 additions in this hot loop.
#ifdef PORTABLE_JS
typedef double fe_acc;
static u32 carry15(fe_acc *v) {
  u32 carry = (u32)(*v / 32768.0);
  *v -= carry * 32768.0;
  return carry;
}
#else
typedef u64 fe_acc;
static u64 carry15(fe_acc *v) {
  u64 carry = *v >> 15;
  *v &= 32767;
  return carry;
}
#endif
static fe reduce_fe(fe_acc t[17]) {
  for (int pass = 0; pass < 3; pass++) {
    for (int i = 0; i < 16; i++)
      t[i + 1] += carry15(&t[i]);
    t[0] += 19 * carry15(&t[16]);
  }
  fe a;
  for (int i = 0; i < 17; i++)
    a.x[i] = (u32)t[i];
  return a;
}
static fe fadd(fe a, fe b) {
  fe_acc t[17];
  for (int i = 0; i < 17; i++)
    t[i] = a.x[i] + b.x[i];
  return reduce_fe(t);
}
static fe fsub(fe a, fe b) {
  fe_acc t[17];
  for (int i = 0; i < 17; i++)
    t[i] = a.x[i] + 2u * (i ? 32767 : 32749) - b.x[i];
  return reduce_fe(t);
}
static fe fmul(fe a, fe b) {
  fe_acc t[33] = {0};
  for (int i = 0; i < 17; i++)
    for (int j = 0; j < 17; j++)
      // Each multiplicand fits in 15 bits. Only the accumulator needs 64 bits.
      t[i + j] += a.x[i] * b.x[j];
  for (int i = 17; i < 33; i++)
    t[i - 17] += 19 * t[i];
  return reduce_fe(t);
}
static fe squares(fe v, int count) {
  for (int i = 0; i < count; i++)
    v = fmul(v, v);
  return v;
}
// The shared addition chain reaches x^(2^250-1). The two public exponents
// then need only five or two final squarings.
static fe fpow(fe x, int inverse) {
  fe x2 = squares(x, 1), x9 = fmul(squares(x2, 2), x), x11 = fmul(x9, x2);
  fe e5 = fmul(squares(x11, 1), x9), e10 = fmul(squares(e5, 5), e5);
  fe e20 = fmul(squares(e10, 10), e10), e40 = fmul(squares(e20, 20), e20);
  fe e50 = fmul(squares(e40, 10), e10), e100 = fmul(squares(e50, 50), e50);
  fe e200 = fmul(squares(e100, 100), e100), e250 = fmul(squares(e200, 50), e50);
  return inverse ? fmul(squares(e250, 5), x11) : fmul(squares(e250, 2), x2);
}
static void fswap(fe *a, fe *b, u32 bit) {
  for (int i = 0; i < 17; i++) {
    u32 d = (a->x[i] ^ b->x[i]) & (0u - bit);
    a->x[i] ^= d;
    b->x[i] ^= d;
  }
}
static fe unpack_fe(const byte *in) {
  fe a = {{0}};
  for (int i = 0; i < 255; i++)
    a.x[i / 15] |= ((in[i / 8] >> (i % 8)) & 1u) << (i % 15);
  return a;
}
static void pack_fe(byte *out, fe a) {
  fe plus;
  u32 carry = 19;
  for (int i = 0; i < 17; i++) {
    carry += a.x[i];
    plus.x[i] = carry & 32767;
    carry >>= 15;
  }
  fswap(&a, &plus, carry);
  memset(out, 0, 32);
  for (int i = 0; i < 255; i++)
    out[i / 8] |= ((a.x[i / 15] >> (i % 15)) & 1u) << (i % 8);
}
static int same_bytes(const byte *a, const byte *b, int n) {
  u32 diff = 0;
  for (int i = 0; i < n; i++)
    diff |= a[i] ^ b[i];
  return diff == 0;
}
byte *curve_io(void) { return transfer; }
// Input scalar[32], u[32]. Output shared secret at offset 64.
int x25519_op(void) {
  byte k[32];
  memcpy(k, transfer, 32);
  k[0] &= 248;
  k[31] = (k[31] & 127) | 64;
  fe x = unpack_fe(transfer + 32), a = one, b = {{0}}, c = x, d = one,
     constant = {{23361, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0}};
  u32 swapped = 0;
  for (int i = 254; i >= 0; i--) {
    u32 bit = (k[i / 8] >> (i % 8)) & 1u;
    fswap(&a, &c, swapped ^ bit);
    fswap(&b, &d, swapped ^ bit);
    swapped = bit;
    fe sum = fadd(a, b), sub = fsub(a, b), aa = fmul(sum, sum), bb = fmul(sub, sub), e = fsub(aa, bb);
    fe da = fmul(fsub(c, d), sum), cb = fmul(fadd(c, d), sub);
    c = fadd(da, cb);
    c = fmul(c, c);
    d = fsub(da, cb);
    d = fmul(x, fmul(d, d));
    a = fmul(aa, bb);
    b = fmul(e, fadd(aa, fmul(constant, e)));
  }
  fswap(&a, &c, swapped);
  fswap(&b, &d, swapped);
  pack_fe(transfer + 64, fmul(a, fpow(b, 1)));
  byte zero[32] = {0};
  return !same_bytes(transfer + 64, zero, 32);
}
typedef struct {
  fe x, y, z, t;
} ed_point;
static ed_point identity(void) {
  ed_point p = {.y = one, .z = one};
  return p;
}
static ed_point point_add(ed_point a, ed_point b) {
  fe u = fmul(fsub(a.y, a.x), fsub(b.y, b.x)), v = fmul(fadd(a.y, a.x), fadd(b.y, b.x));
  fe c = fmul(fadd(ed_d, ed_d), fmul(a.t, b.t)), d = fmul(fadd(a.z, a.z), b.z);
  fe e = fsub(v, u), f = fsub(d, c), g = fadd(d, c), h = fadd(v, u);
  ed_point out = {fmul(e, f), fmul(g, h), fmul(f, g), fmul(e, h)};
  return out;
}
static ed_point point_double(ed_point p) {
  fe a = fmul(p.x, p.x), b = fmul(p.y, p.y), z = fmul(p.z, p.z), sum = fadd(p.x, p.y);
  fe e = fsub(fsub(fmul(sum, sum), a), b), g = fsub(b, a), f = fsub(g, fadd(z, z)),
     h = fsub((fe){{0}}, fadd(a, b));
  return (ed_point){fmul(e, f), fmul(g, h), fmul(f, g), fmul(e, h)};
}
static ed_point point_mul(const byte scalar[32], ed_point p) {
  ed_point table[16];
  table[0] = identity();
  table[1] = p;
  for (int i = 2; i < 16; i++)
    table[i] = point_add(table[i - 1], p);
  ed_point acc = identity();
  for (int i = 63; i >= 0; i--) {
    for (int j = 0; j < 4; j++)
      acc = point_double(acc);
    u32 digit = (scalar[i / 2] >> (4 * (i % 2))) & 15u;
    ed_point selected = {0};
    for (u32 j = 0; j < 16; j++) {
      u32 mask = 0u - (((j ^ digit) - 1) >> 31);
      for (int limb = 0; limb < 17; limb++) {
        selected.x.x[limb] |= table[j].x.x[limb] & mask;
        selected.y.x[limb] |= table[j].y.x[limb] & mask;
        selected.z.x[limb] |= table[j].z.x[limb] & mask;
        selected.t.x[limb] |= table[j].t.x[limb] & mask;
      }
    }
    acc = point_add(acc, selected);
  }
  return acc;
}
#include "ed25519-comb.h"

// Column i uses scalar bits i, i+64, i+128 and i+192. The comb needs only
// 64 doublings and the same table scan for public and secret scalars.
static ed_point point_mul_base(const byte scalar[32]) {
  ed_point acc = identity();
  for (int i = 63; i >= 0; i--) {
    u32 digit = 0;
    for (int j = 0; j < 4; j++)
      digit |= ((scalar[i / 8 + j * 8] >> (i % 8)) & 1u) << j;
    ed_point selected = {.z = one};
    for (u32 j = 0; j < 16; j++) {
      u32 mask = 0u - (((j ^ digit) - 1u) >> 31);
      for (int k = 0; k < 17; k++) {
        selected.x.x[k] |= ed_base_comb[j][0][k] & mask;
        selected.y.x[k] |= ed_base_comb[j][1][k] & mask;
        selected.t.x[k] |= ed_base_comb[j][2][k] & mask;
      }
    }
    acc = point_add(point_double(acc), selected);
  }
  return acc;
}
static void point_pack(byte out[32], ed_point p) {
  fe inv = fpow(p.z, 1);
  byte x[32];
  pack_fe(x, fmul(p.x, inv));
  pack_fe(out, fmul(p.y, inv));
  out[31] |= (x[0] & 1) << 7;
}
static int point_unpack(ed_point *p, const byte in[32]) {
  fe y = unpack_fe(in), yy = fmul(y, y), xx = fmul(fsub(yy, one), fpow(fadd(fmul(ed_d, yy), one), 1));
  fe x = fpow(xx, 0);
  byte check[32], zero[32] = {0}, encoded[32];
  pack_fe(check, fsub(fmul(x, x), xx));
  if (!same_bytes(check, zero, 32))
    x = fmul(x, sqrt_m1);
  pack_fe(check, fsub(fmul(x, x), xx));
  if (!same_bytes(check, zero, 32))
    return 0;
  pack_fe(check, x);
  if ((check[0] & 1) != (in[31] >> 7))
    x = fsub((fe){{0}}, x);
  *p = (ed_point){x, y, one, fmul(x, y)};
  point_pack(encoded, *p);
  return same_bytes(encoded, in, 32);
}
// Remove one order from a value strictly below twice the order, with mask selection.
static void reduce_order_once(byte s[32]) {
  byte reduced[32];
  u32 borrow = 0;
  for (int i = 0; i < 32; i++) {
    u32 n = (u32)s[i] - order[i] - borrow;
    reduced[i] = (byte)n;
    borrow = n >> 31;
  }
  for (int i = 0; i < 32; i++)
    s[i] ^= (s[i] ^ reduced[i]) & (borrow - 1);
}
static void reduce_scalar(byte out[32], const byte wide[64]) {
  memset(out, 0, 32);
  for (int i = 511; i >= 0; i--) {
    u32 bit = (wide[i / 8] >> (i % 8)) & 1u;
    for (int j = 0; j < 32; j++) {
      u32 n = 2u * out[j] + bit;
      out[j] = (byte)n;
      bit = n >> 8;
    }
    reduce_order_once(out);
  }
}
void ed_reduce(void) { reduce_scalar(transfer + 64, transfer); }
void ed_base(void) { point_pack(transfer + 32, point_mul_base(transfer)); }
void ed_response(void) {
  // r, challenge and expanded secret scalar are in adjacent slots.
  u32 digits[64] = {0};
  byte wide[64];
  for (int i = 0; i < 32; i++) {
    digits[i] += transfer[i];
    for (int j = 0; j < 32; j++)
      digits[i + j] += (u32)transfer[32 + i] * transfer[64 + j];
  }
  for (int i = 0; i < 64; i++) {
    wide[i] = (byte)digits[i];
    if (i < 63)
      digits[i + 1] += digits[i] >> 8;
  }
  reduce_scalar(transfer + 96, wide);
}
int ed_check(void) {
  // A, R, S, reduced challenge. Strict verification checks canonical encodings and subgroup membership.
  ed_point a, r;
  byte s[32], out[32], id[32] = {1};
  memcpy(s, transfer + 64, 32);
  reduce_order_once(s);
  if (!same_bytes(s, transfer + 64, 32) || !point_unpack(&a, transfer) || !point_unpack(&r, transfer + 32) ||
      same_bytes(transfer, id, 32))
    return 0;
  point_pack(out, point_mul(order, a));
  if (!same_bytes(out, id, 32))
    return 0;
  point_pack(out, point_add(r, point_mul(transfer + 96, a)));
  byte left[32];
  point_pack(left, point_mul_base(s));
  return same_bytes(left, out, 32);
}
