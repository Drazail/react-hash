// FIPS 202 sponge shared by the FIPS 203, 204 and 205 profiles.
#include "kernel-memory.h"

#ifdef PORTABLE_JS
// The generated JS uses the package's existing 32-bit-lane permutation.
__attribute__((import_module("env"), import_name("permuteLanes"))) void js_keccak(u64 state[25],
                                                                                  u64 scratch[25]);
static void keccak_f(u64 state[25]) {
  u64 scratch[25];
  js_keccak(state, scratch);
}
#else
#include "keccak-f.h"
#endif
typedef struct {
  u64 lanes[25];
  u32 rate, pos;
} sponge;
static void absorb_bytes(sponge *s, const byte *data, size_t n) {
  byte *p = (byte *)s->lanes;
  for (size_t i = 0; i < n; i++) {
    p[s->pos++] ^= data[i];
    if (s->pos == s->rate) {
      keccak_f(s->lanes);
      s->pos = 0;
    }
  }
}
static void pad(sponge *s, int domain) {
  byte *p = (byte *)s->lanes;
  p[s->pos] ^= domain;
  p[s->rate - 1] ^= 128;
  s->pos = s->rate;
}
static void squeeze_bytes(sponge *s, byte *out, size_t n) {
  for (size_t i = 0; i < n; i++) {
    if (s->pos == s->rate) {
      keccak_f(s->lanes);
      s->pos = 0;
    }
    out[i] = ((byte *)s->lanes)[s->pos++];
  }
}
static void hash_parts(byte *out, size_t len, int rate, int domain, const byte *a, size_t na, const byte *b,
                       size_t nb) {
  sponge s = {.rate = rate};
  absorb_bytes(&s, a, na);
  absorb_bytes(&s, b, nb);
  pad(&s, domain);
  squeeze_bytes(&s, out, len);
}
static void pack_bits(byte *out, const int32_t *p, int count, int bits) {
  u32 acc = 0, used = 0, mask = (1u << bits) - 1;
  for (int i = 0; i < count; i++) {
    acc |= ((u32)p[i] & mask) << used;
    used += bits;
    while (used >= 8) {
      *out++ = (byte)acc;
      acc >>= 8;
      used -= 8;
    }
  }
}
static void unpack_bits(int32_t *out, const byte *input, int count, int bits) {
  u32 acc = 0, used = 0, mask = (1u << bits) - 1;
  for (int i = 0; i < count; i++) {
    while (used < (u32)bits) {
      acc |= (u32)*input++ << used;
      used += 8;
    }
    out[i] = acc & mask;
    acc >>= bits;
    used -= bits;
  }
}
#include "mldsa.h"
#include "mlkem.h"
#include "slhdsa.h"
