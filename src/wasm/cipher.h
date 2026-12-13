// RFC 8439 ChaCha20 / Poly1305, HChaCha20 and the libsodium secretstream wire profile.
static u32 load32le(const byte *p) { return (u32)p[0] | (u32)p[1] << 8 | (u32)p[2] << 16 | (u32)p[3] << 24; }
static void store32le(byte *p, u32 n) {
  for (int i = 0; i < 4; i++)
    p[i] = n >> (8 * i);
}
static u32 rol(u32 x, int n) { return (x << n) | (x >> (32 - n)); }
static void quarter(u32 *s, int a, int b, int c, int d) {
  s[a] += s[b];
  s[d] = rol(s[d] ^ s[a], 16);
  s[c] += s[d];
  s[b] = rol(s[b] ^ s[c], 12);
  s[a] += s[b];
  s[d] = rol(s[d] ^ s[a], 8);
  s[c] += s[d];
  s[b] = rol(s[b] ^ s[c], 7);
}
static void ch_block(byte out[64], const byte key[32], const byte *nonce, u32 counter, int h) {
  u32 init[16] = {0x61707865, 0x3320646e, 0x79622d32, 0x6b206574}, s[16];
  for (int i = 0; i < 8; i++)
    init[4 + i] = load32le(key + 4 * i);
  init[12] = counter;
  for (int i = 0; i < (h ? 4 : 3); i++)
    init[(h ? 12 : 13) + i] = load32le(nonce + i * 4);
  memcpy(s, init, 64);
  for (int n = 0; n < 10; n++) {
    for (int i = 0; i < 4; i++)
      quarter(s, i, i + 4, i + 8, i + 12);
    for (int i = 0; i < 4; i++)
      quarter(s, i, 4 + (i + 1) % 4, 8 + (i + 2) % 4, 12 + (i + 3) % 4);
  }
  if (h) {
    for (int i = 0; i < 8; i++)
      store32le(out + 4 * i, s[i < 4 ? i : i + 8]);
  } else
    for (int i = 0; i < 16; i++)
      store32le(out + 4 * i, s[i] + init[i]);
}
static void ch_xor(byte *out, const byte *in, u32 n, const byte *key, const byte *nonce, u32 counter) {
  byte block[64];
  while (n) {
    ch_block(block, key, nonce, counter++, 0);
    u32 take = n < 64 ? n : 64;
    for (u32 i = 0; i < take; i++)
      out[i] = in[i] ^ block[i];
    in += take;
    out += take;
    n -= take;
  }
}
typedef struct {
  u32 h[5], r[5], s[4];
  byte buf[16];
  int used;
} poly;
static void poly_start(poly *p, const byte key[32]) {
  memset(p, 0, sizeof(*p));
  byte r[16];
  memcpy(r, key, 16);
  for (int i = 3; i < 16; i += 4)
    r[i] &= 15;
  for (int i = 4; i < 16; i += 4)
    r[i] &= 252;
  for (int bit = 0; bit < 128; bit++)
    p->r[bit / 26] |= ((r[bit / 8] >> (bit % 8)) & 1u) << (bit % 26);
  for (int i = 0; i < 4; i++)
    p->s[i] = load32le(key + 16 + 4 * i);
}
static void poly_block(poly *p, int len) {
  const u32 mask = 0x3ffffff;
  byte *b = p->buf;
  u32 h[5], top = 1u << 24;
  if (len < 16) {
    memset(b + len, 0, 16 - len);
    b[len] = 1;
    top = 0;
  }
  h[0] = p->h[0] + (load32le(b) & mask);
  h[1] = p->h[1] + ((load32le(b + 3) >> 2) & mask);
  h[2] = p->h[2] + ((load32le(b + 6) >> 4) & mask);
  h[3] = p->h[3] + ((load32le(b + 9) >> 6) & mask);
  h[4] = p->h[4] + (load32le(b + 12) >> 8) + top;
  u64 product[5] = {0};
  for (int i = 0; i < 5; i++)
    for (int j = 0; j < 5; j++)
      product[(i + j) % 5] += (u64)h[i] * p->r[j] * (i + j >= 5 ? 5 : 1);
  for (int i = 0; i < 4; i++) {
    product[i + 1] += product[i] >> 26;
    p->h[i] = product[i] & mask;
  }
  p->h[4] = product[4] & mask;
  u64 folded = p->h[0] + 5 * (product[4] >> 26);
  p->h[1] += folded >> 26;
  p->h[0] = folded & mask;
  p->used = 0;
}
static void poly_data(poly *p, const byte *data, u32 n) {
  while (n) {
    u32 take = 16 - p->used;
    if (take > n)
      take = n;
    memcpy(p->buf + p->used, data, take);
    p->used += take;
    data += take;
    n -= take;
    if (p->used == 16)
      poly_block(p, 16);
  }
}
static void poly_final(poly *p, byte out[16]) {
  u32 *h = p->h, mask = 0x3ffffff;
  if (p->used)
    poly_block(p, p->used);
  for (int pass = 0; pass < 2; pass++) {
    for (int i = 0; i < 4; i++) {
      h[i + 1] += h[i] >> 26;
      h[i] &= mask;
    }
    h[0] += 5 * (h[4] >> 26);
    h[4] &= mask;
  }
  u32 carry = 5, g[5];
  for (int i = 0; i < 5; i++) {
    carry += h[i];
    g[i] = carry & mask;
    carry >>= 26;
  }
  for (int i = 0; i < 5; i++)
    h[i] ^= (h[i] ^ g[i]) & (0u - carry);
  u64 add = 0;
  for (int i = 0; i < 4; i++) {
    int shift = (32 * i) % 26, limb = 32 * i / 26;
    u32 w = h[limb] >> shift | h[limb + 1] << (26 - shift);
    add += (u64)w + p->s[i];
    store32le(out + 4 * i, (u32)add);
    add >>= 32;
  }
}
static void secret_rekey(byte *state) {
  byte mix[40];
  memcpy(mix, state, 32);
  memcpy(mix + 32, state + 36, 8);
  ch_xor(mix, mix, 40, state, state + 32, 0);
  memcpy(state, mix, 32);
  memcpy(state + 36, mix + 32, 8);
  store32le(state + 32, 1);
}
void stream_init(void) {
  byte *p = pq_io(), sub[64];
  ch_block(sub, p, p + 32, 0, 1);
  memcpy(p + 56, sub, 32);
  store32le(p + 88, 1);
  memcpy(p + 92, p + 48, 8);
}
// Inputs: key + nonce (or stream state), aad, message/record. Output is disjoint.
// Profiles: 0 IETF, 1 XChaCha, 2 secretstream. For streams also output the advanced state and tag.
int ch_transform(u32 mode, u32 open, u32 na, u32 n, u32 tag) {
  byte *p = pq_io(), *ad = p + (mode == 1 ? 56 : 44), *input = ad + na, *out = input + n;
  int stream = mode == 2;
  u32 overhead = 16 + stream;
  if (open && n < overhead)
    return 0;
  u32 length = open ? n - overhead : n;
  byte sub[64], nonce[12] = {0}, block[64], mac[16], zeros[16] = {0}, lens[16] = {0};
  const byte *key = p;
  if (mode == 1) {
    ch_block(sub, p, p + 32, 0, 1);
    key = sub;
    memcpy(nonce + 4, p + 48, 8);
  } else
    memcpy(nonce, p + 32, 12);
  ch_block(block, key, nonce, 0, 0);
  poly h;
  poly_start(&h, block);
  poly_data(&h, ad, na);
  poly_data(&h, zeros, (0u - na) & 15);
  if (stream) {
    ch_block(block, key, nonce, 1, 0);
    if (open) {
      tag = input[0] ^ block[0];
      block[0] = input[0];
    } else {
      block[0] ^= tag;
      out[0] = block[0];
    }
    poly_data(&h, block, 64);
  }
  const byte *ct = open ? input + stream : out + stream;
  if (!open)
    ch_xor(out + stream, input, length, key, nonce, stream ? 2 : 1);
  poly_data(&h, ct, length);
  poly_data(&h, zeros, (stream ? length : 0u - length) & 15);
  store32le(lens, na);
  store32le(lens + 8, length + (stream ? 64 : 0));
  poly_data(&h, lens, 16);
  poly_final(&h, mac);
  if (open) {
    u32 diff = 0;
    for (int i = 0; i < 16; i++)
      diff |= mac[i] ^ ct[length + i];
    if (diff || (stream && tag > 3))
      return 0;
    ch_xor(out, ct, length, key, nonce, stream ? 2 : 1);
  } else
    memcpy(out + stream + length, mac, 16);
  if (stream) {
    byte *next = out + (open ? length : length + overhead);
    memcpy(next, p, 44);
    for (int i = 0; i < 8; i++)
      next[36 + i] ^= mac[i];
    u32 counter = load32le(next + 32) + 1;
    store32le(next + 32, counter);
    if ((tag & 2) || !counter)
      secret_rekey(next);
    next[44] = tag;
  }
  return 1;
}
