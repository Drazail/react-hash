// NIST short Weierstrass curves with a = -3. The kernel uses whole 32-bit
// limbs. The external adapter removes the two leading padding bytes for P-521.
enum { EC_MAX_WORDS = 17, EC_MAX_BYTES = 68, EC_MAX_POINT = 137 };
typedef struct { int words; u32 prime[17], order[17], gx[17], gy[17], b[17]; } curve_params;
static const curve_params params256 = {
  8,
  {0xffffffffu, 0xffffffffu, 0xffffffffu, 0x00000000u, 0x00000000u, 0x00000000u, 0x00000001u, 0xffffffffu},
  {0xfc632551u, 0xf3b9cac2u, 0xa7179e84u, 0xbce6faadu, 0xffffffffu, 0xffffffffu, 0x00000000u, 0xffffffffu},
  {0xd898c296u, 0xf4a13945u, 0x2deb33a0u, 0x77037d81u, 0x63a440f2u, 0xf8bce6e5u, 0xe12c4247u, 0x6b17d1f2u},
  {0x37bf51f5u, 0xcbb64068u, 0x6b315eceu, 0x2bce3357u, 0x7c0f9e16u, 0x8ee7eb4au, 0xfe1a7f9bu, 0x4fe342e2u},
  {0x27d2604bu, 0x3bce3c3eu, 0xcc53b0f6u, 0x651d06b0u, 0x769886bcu, 0xb3ebbd55u, 0xaa3a93e7u, 0x5ac635d8u},
};
static const curve_params params384 = {
  12,
  {0xffffffffu, 0x00000000u, 0x00000000u, 0xffffffffu, 0xfffffffeu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu},
  {0xccc52973u, 0xecec196au, 0x48b0a77au, 0x581a0db2u, 0xf4372ddfu, 0xc7634d81u, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu},
  {0x72760ab7u, 0x3a545e38u, 0xbf55296cu, 0x5502f25du, 0x82542a38u, 0x59f741e0u, 0x8ba79b98u, 0x6e1d3b62u, 0xf320ad74u, 0x8eb1c71eu, 0xbe8b0537u, 0xaa87ca22u},
  {0x90ea0e5fu, 0x7a431d7cu, 0x1d7e819du, 0x0a60b1ceu, 0xb5f0b8c0u, 0xe9da3113u, 0x289a147cu, 0xf8f41dbdu, 0x9292dc29u, 0x5d9e98bfu, 0x96262c6fu, 0x3617de4au},
  {0xd3ec2aefu, 0x2a85c8edu, 0x8a2ed19du, 0xc656398du, 0x5013875au, 0x0314088fu, 0xfe814112u, 0x181d9c6eu, 0xe3f82d19u, 0x988e056bu, 0xe23ee7e4u, 0xb3312fa7u},
};
static const curve_params params521 = {
  17,
  {0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0x000001ffu},
  {0x91386409u, 0xbb6fb71eu, 0x899c47aeu, 0x3bb5c9b8u, 0xf709a5d0u, 0x7fcc0148u, 0xbf2f966bu, 0x51868783u, 0xfffffffau, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0xffffffffu, 0x000001ffu},
  {0xc2e5bd66u, 0xf97e7e31u, 0x856a429bu, 0x3348b3c1u, 0xa2ffa8deu, 0xfe1dc127u, 0xefe75928u, 0xa14b5e77u, 0x6b4d3dbau, 0xf828af60u, 0x053fb521u, 0x9c648139u, 0x2395b442u, 0x9e3ecb66u, 0x0404e9cdu, 0x858e06b7u, 0x000000c6u},
  {0x9fd16650u, 0x88be9476u, 0xa272c240u, 0x353c7086u, 0x3fad0761u, 0xc550b901u, 0x5ef42640u, 0x97ee7299u, 0x273e662cu, 0x17afbd17u, 0x579b4468u, 0x98f54449u, 0x2c7d1bd9u, 0x5c8a5fb4u, 0x9a3bc004u, 0x39296a78u, 0x00000118u},
  {0x6b503f00u, 0xef451fd4u, 0x3d2c34f1u, 0x3573df88u, 0x3bb1bf07u, 0x1652c0bdu, 0xec7e937bu, 0x56193951u, 0x8ef109e1u, 0xb8b48991u, 0x99b315f3u, 0xa2da725bu, 0xb68540eeu, 0x929a21a0u, 0x8e1c9a1fu, 0x953eb961u, 0x00000051u},
};
static const curve_params *curve;
typedef struct {
  u32 a[EC_MAX_WORDS];
} fe;
typedef struct {
  fe x, y, z;
} jac;
static modctx field, scalars;
static fe fplus(fe a, fe b) {
  fe r;
  mod_add(r.a, a.a, b.a, &field);
  return r;
}
static fe fminus(fe a, fe b) {
  fe r;
  mod_sub(r.a, a.a, b.a, &field);
  return r;
}
static fe ftimes(fe a, fe b) {
  fe r;
  mont(r.a, a.a, b.a, &field);
  return r;
}
static fe fconstant(const u32 *v) {
  fe r;
  mont(r.a, v, field.r2, &field);
  return r;
}
static jac generator(void) {
  u32 one[EC_MAX_WORDS] = {1};
  return (jac){fconstant(curve->gx), fconstant(curve->gy), fconstant(one)};
}
static int is_zero(fe v) {
  fe zero = {{0}};
  return equal_limbs(v.a, zero.a, curve->words);
}
static void choose_pt(jac *a, const jac *b, u32 use) {
  select_limbs(a->x.a, a->x.a, b->x.a, curve->words, use);
  select_limbs(a->y.a, a->y.a, b->y.a, curve->words, use);
  select_limbs(a->z.a, a->z.a, b->z.a, curve->words, use);
}
static jac jac_double(jac p) {
  fe delta = ftimes(p.z, p.z), gamma = ftimes(p.y, p.y), beta = ftimes(p.x, gamma);
  fe alpha = ftimes(fminus(p.x, delta), fplus(p.x, delta));
  alpha = fplus(alpha, fplus(alpha, alpha));
  fe b4 = fplus(beta, beta);
  b4 = fplus(b4, b4);
  fe x = fminus(ftimes(alpha, alpha), fplus(b4, b4)), g2 = ftimes(gamma, gamma);
  g2 = fplus(g2, g2);
  g2 = fplus(g2, g2);
  g2 = fplus(g2, g2);
  fe y = fminus(ftimes(alpha, fminus(b4, x)), g2), z = ftimes(p.y, p.z);
  return (jac){x, y, fplus(z, z)};
}
static jac jac_add(jac p, jac q) {
  fe zz1 = ftimes(p.z, p.z), zz2 = ftimes(q.z, q.z), u1 = ftimes(p.x, zz2), u2 = ftimes(q.x, zz1);
  fe s1 = ftimes(p.y, ftimes(q.z, zz2)), s2 = ftimes(q.y, ftimes(p.z, zz1));
  fe h = fminus(u2, u1), r = fminus(s2, s1), hh = ftimes(h, h), hhh = ftimes(hh, h), v = ftimes(u1, hh);
  fe x = fminus(fminus(ftimes(r, r), hhh), fplus(v, v));
  jac sum = {x, fminus(ftimes(r, fminus(v, x)), ftimes(s1, hhh)), ftimes(ftimes(p.z, q.z), h)};
  jac twice = jac_double(p);
  choose_pt(&sum, &twice, is_zero(h) & is_zero(r));
  choose_pt(&sum, &q, is_zero(p.z));
  choose_pt(&sum, &p, is_zero(q.z));
  return sum;
}
static jac jac_mul(jac p, const byte *scalar) {
  jac table[16] = {0};
  table[1] = p;
  for (int i = 2; i < 16; i++)
    table[i] = jac_add(table[i - 1], p);
  jac acc = {0};
  for (int i = 0; i < 8 * curve->words; i++) {
    for (int j = 0; j < 4; j++)
      acc = jac_double(acc);
    u32 digit = (scalar[i / 2] >> (i % 2 ? 0 : 4)) & 15u;
    jac selected = {0};
    for (u32 j = 0; j < 16; j++)
      choose_pt(&selected, &table[j], ((j ^ digit) - 1) >> 31);
    acc = jac_add(acc, selected);
  }
  return acc;
}
static int jac_pack(byte *out, jac p) {
  if (is_zero(p.z))
    return 0;
  fe inv;
  inverse_prime(inv.a, p.z.a, &field);
  fe z2 = ftimes(inv, inv);
  out[0] = 4;
  write_residue(out + 1, ftimes(p.x, z2).a, &field);
  write_residue(out + 1 + 4 * curve->words, ftimes(p.y, ftimes(z2, inv)).a, &field);
  return 1;
}
static int jac_read(jac *p, const byte *src) {
  if (src[0] != 4 || !read_residue(p->x.a, src + 1, &field) || !read_residue(p->y.a, src + 1 + 4 * curve->words, &field))
    return 0;
  memcpy(p->z.a, field.one, 4 * curve->words);
  fe x = p->x;
  fe rhs = fplus(fminus(ftimes(x, ftimes(x, x)), fplus(x, fplus(x, x))), fconstant(curve->b));
  return equal_limbs(rhs.a, ftimes(p->y, p->y).a, curve->words);
}
static int scalar_read(fe *v, const byte *src) { return read_residue(v->a, src, &scalars) && !is_zero(*v); }
static void reduce256(fe *v, const byte *bytes) {
  u32 x[EC_MAX_WORDS], sub[EC_MAX_WORDS];
  load_be(x, bytes, curve->words);
  u32 b = limbs_sub(sub, x, scalars.m, curve->words);
  select_limbs(x, sub, x, curve->words, b);
  mont(v->a, x, scalars.r2, &scalars);
}
static int p_setup(u32 profile) {
  curve = profile == 384 ? &params384 : profile == 521 ? &params521 : &params256;
  setup_mod(&field, curve->prime, curve->words);
  setup_mod(&scalars, curve->order, curve->words);
  return 4 * curve->words;
}
// DER adapters provide SEC1 wire bytes (66-byte values for P-521).
// Layout: optional private scalar, followed by an optional uncompressed point.
int ec_validate_key(u32 profile, u32 has_private, u32 has_public) {
  if ((profile != 256 && profile != 384 && profile != 521) ||
      has_private > 1 || has_public > 1 || !(has_private | has_public)) return 0;
  int width = p_setup(profile), size = (profile + 7) / 8;
  byte *wire = pq_io();
  byte scalar[EC_MAX_BYTES] = {0}, point[EC_MAX_POINT] = {0};
  if (has_private) {
    fe d;
    memcpy(scalar + width - size, wire, size);
    if (!scalar_read(&d, scalar)) return 0;
    wire += size;
  }
  if (has_public) {
    jac peer;
    point[0] = wire[0];
    for (int i = 0; i < 2; i++)
      memcpy(point + 1 + i * width + width - size, wire + 1 + i * size, size);
    if (!jac_read(&peer, point)) return 0;
    // All three curves have cofactor one. Also bind any optional RFC 5915
    // publicKey field to its private scalar before returning that scalar.
    if (has_private) {
      byte derived[EC_MAX_POINT];
      if (!jac_pack(derived, jac_mul(generator(), scalar))) return 0;
      u32 diff = 0;
      for (int i = 0; i < 2 * width + 1; i++) diff |= point[i] ^ derived[i];
      return diff == 0;
    }
  }
  return 1;
}
int p256_public(u32 profile) {
  int width = p_setup(profile);
  byte *p = pq_io();
  fe d;
  if (!scalar_read(&d, p))
    return 0;
  return jac_pack(p + width, jac_mul(generator(), p));
}
int p256_agree(u32 profile) {
  int width = p_setup(profile);
  byte *p = pq_io();
  jac peer;
  fe d;
  byte point[EC_MAX_POINT];
  if (!scalar_read(&d, p) || !jac_read(&peer, p + width) || !jac_pack(point, jac_mul(peer, p)))
    return 0;
  memcpy(p + 3 * width + 1, point + 1, width);
  return 1;
}
int p256_sign_hash(u32 profile) {
  int width = p_setup(profile);
  byte *p = pq_io(), *k = p + width, *hash = k + width, *sig = hash + width, point[EC_MAX_POINT];
  fe d, nonce, z, r, s;
  if (!scalar_read(&d, p) || !scalar_read(&nonce, k) || !jac_pack(point, jac_mul(generator(), k)))
    return 0;
  reduce256(&r, point + 1);
  reduce256(&z, hash);
  mont(s.a, r.a, d.a, &scalars);
  mod_add(s.a, s.a, z.a, &scalars);
  inverse_prime(nonce.a, nonce.a, &scalars);
  mont(s.a, s.a, nonce.a, &scalars);
  if (is_zero(r) || is_zero(s))
    return 0;
  write_residue(sig, r.a, &scalars);
  write_residue(sig + width, s.a, &scalars);
  return 1;
}
void p256_verify_hash(u32 profile) {
  int width = p_setup(profile);
  byte *p = pq_io(), *sig = p + 2 * width + 1, *hash = sig + 2 * width, *out = hash + width;
  *out = 0;
  jac peer;
  fe z, r, s;
  byte u[EC_MAX_BYTES], v[EC_MAX_BYTES], point[EC_MAX_POINT];
  if (!jac_read(&peer, p) || !scalar_read(&r, sig) || !scalar_read(&s, sig + width))
    return;
  inverse_prime(s.a, s.a, &scalars);
  reduce256(&z, hash);
  mont(z.a, z.a, s.a, &scalars);
  write_residue(u, z.a, &scalars);
  mont(z.a, r.a, s.a, &scalars);
  write_residue(v, z.a, &scalars);
  if (!jac_pack(point, jac_add(jac_mul(generator(), u), jac_mul(peer, v))))
    return;
  reduce256(&z, point + 1);
  *out = equal_limbs(z.a, r.a, curve->words);
}
