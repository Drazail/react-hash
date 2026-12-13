// Build each family with a native compiler and undefined-behavior instrumentation.
// A fixed arena replaces wasm32 linear memory for the test executable.
#include <stdint.h>
#include <stddef.h>
#include <assert.h>
#define memcpy hash_test_memcpy
#define memset hash_test_memset
#define __builtin_wasm_memory_size(index) ((size_t)65536)
#define __builtin_wasm_memory_grow(index, pages) ((size_t)-1)
unsigned char __heap_base[1 << 20] __attribute__((aligned(16)));
unsigned char __stack_low[1], __stack_high[1];

#if defined(TEST_PQ)
#include "../src/wasm/pq.c"
int main(void) {
  // Includes noncanonical 12-bit decoded inputs and the largest ML-KEM accumulator.
  for (u32 x = 0; x < (1u << 25); x++) {
    assert(k_reduce(x) == x % KQ);
    assert(k_quotient(x) == x / KQ);
  }
  assert(k_quotient(UINT32_MAX) == UINT32_MAX / KQ);
  byte *p = pq_io();
  for (int i = 0; i < 64; i++)
    p[i] = (byte)i;
  kem_keygen();
  byte secret[DK];
  memcpy(secret, p + 64 + EK, DK);
  for (int i = 0; i < EK; i++)
    p[i] = p[64 + i];
  memset(p + EK, 42, 32);
  assert(kem_encap());
  byte ct[CT], key[32];
  memcpy(ct, p + EK + 32, CT);
  memcpy(key, p + EK + 32 + CT, 32);
  memcpy(p, secret, DK);
  memcpy(p + DK, ct, CT);
  assert(kem_decap());
  for (int i = 0; i < 32; i++)
    assert(key[i] == p[DK + CT + i]);
  dsa_keygen();
  byte pk[DPK];
  memcpy(pk, p + 32, DPK);
  for (int i = 0; i < DSK; i++)
    p[i] = p[32 + DPK + i];
  memset(p + DSK, 7, 32);
  assert(dsa_sign(0, 0));
  byte sig[DSIG];
  memcpy(sig, p + DSK + 32, DSIG);
  memcpy(p, pk, DPK);
  memcpy(p + DPK, sig, DSIG);
  dsa_verify(0, 0);
  assert(p[DPK + DSIG] == 1);
  slh_keygen();
  byte spk[32], ssk[64], ssig[SSIG];
  memcpy(spk, p + 48, 32);
  memcpy(ssk, p + 80, 64);
  memcpy(p, ssk, 64);
  memset(p + 64, 9, 16);
  slh_sign(0, 0);
  memcpy(ssig, p + 80, SSIG);
  memcpy(p, spk, 32);
  memcpy(p + 32, ssig, SSIG);
  slh_verify(0, 0);
  assert(p[32 + SSIG] == 1);
}
#elif defined(TEST_DIGESTS)
#include "../src/wasm/digests.c"
int main(void) {
  byte encoded_base[32], scalar[32], reference[32], result[32];
  memset(encoded_base, 0x66, 32);
  encoded_base[0] = 0x58;
  ed_point base;
  assert(point_unpack(&base, encoded_base));
  for (int i = 0; i < 20; i++) {
    memset(scalar, 0, 32);
    if (i < 16) {
      for (int j = 0; j < 4; j++) scalar[8*j] = (i >> j) & 1;
    } else {
      for (int j = 0; j < 32; j++) scalar[j] = (byte)(i * 17 + j * 61);
    }
    point_pack(reference, point_mul(scalar, base));
    point_pack(result, point_mul_base(scalar));
    assert(same_bytes(result, reference, 32));
  }
  for (int id = 1; id <= 8; id++) {
    const int sizes[] = {0, 20, 32, 64, 32, 16, 20, 28, 32};
    byte *io = begin(id, sizes[id]);
    for (int i = 0; i < 65536; i++)
      io[i] = (byte)i;
    update(65536);
    update(3);
    finish();
    read_output(sizes[id]);
    clear_ctx();
  }
  byte *io = curve_io();
  memset(io, 0, 128);
  io[0] = 1;
  io[32] = 9;
  assert(x25519_op());
  ed_base();
  ed_reduce();
  ed_response();
  ed_check();
  assert((uintptr_t)__heap_base <= UINT32_MAX);
  for (int pass = 0; pass < 3; pass++)
    for (int slice = 0; slice < 4; slice++)
      for (int lane = 0; lane < 2; lane++) {
        int first = pass || slice ? 0 : 2;
        argon_segment(64, 3, 2, pass, slice, lane, first, 8 - first);
      }
}
#elif defined(TEST_PUBLICKEY)
#include "../src/wasm/publickey.c"
#include "fixtures/rsa-keygen.h"

static unsigned hex_digit(char c) {
  return c <= '9' ? (unsigned)(c - '0') : (unsigned)(c - 'a' + 10);
}

static void decode_hex(byte *out, const char *hex) {
  for (size_t i = 0; hex[2*i]; i++)
    out[i] = (byte)(16*hex_digit(hex[2*i]) + hex_digit(hex[2*i+1]));
}

static void test_rsa_key_generation(void) {
  enum { half = 128, width = 256, limbs = half / 4 };
  byte *io = pq_io(), expected[7 * half];
  const char *primes[] = {prime_p, prime_q};
  for (int i = 0; i < 2; i++) {
    decode_hex(io, primes[i]);
    assert(rsa_sieve(limbs) == 1);
    memset(io + half, 0, half);
    assert(rsa_witness(limbs) == 2);  // zero is outside the usable witness range
    io[width - 1] = 2;
    assert(rsa_witness(limbs) == 1);
  }
  memset(io, 0xff, half);  // 2^1024 - 1 is divisible by 3
  assert(rsa_sieve(limbs) == 0);
  assert(rsa_witness(limbs) == 0);
  decode_hex(io, prime_p);
  decode_hex(io + half, prime_p);
  assert(rsa_finish_key(limbs) == 0);
  decode_hex(io + half, prime_q);
  assert(rsa_finish_key(limbs) == 1);
  decode_hex(expected, key_components);
  for (size_t i = 0; i < sizeof(expected); i++)
    assert(io[width + i] == expected[i]);

  // Exercise the private primitive with those components and recover message 42.
  memcpy(io, expected, width);
  memset(io + width, 0, width);
  io[2 * width - 1] = 42;
  memcpy(io + 2 * width, expected + width, width);
  decode_hex(io + 3 * width, prime_p);
  decode_hex(io + 3 * width + half, prime_q);
  memset(io + 4 * width, 1, 16);
  assert(rsa_op(width / 4, 1) == 1);
  memcpy(io + width, io + 4 * width + 16, width);
  assert(rsa_op(width / 4, 0) == 1);
  for (size_t i = 0; i < width - 1; i++) assert(io[2 * width + i] == 0);
  assert(io[3 * width - 1] == 42);
}

int main(void) {
  test_rsa_key_generation();
  byte *p = pq_io();
  int bits[] = {256, 384, 521};
  for (int i = 0; i < 3; i++) {
    int profile = bits[i], w = 4 * ((profile + 31) / 32), point = 2 * w + 1;
    memset(p, 0, 6 * w + 1);
    p[w-1] = 1;
    assert(p256_public(profile));
    assert(p256_agree(profile));
    memset(p, 0, 3*w);
    p[w-1] = 7;
    p[2*w-1] = 3;
    assert(p256_sign_hash(profile));
    byte sig[136];
    memcpy(sig, p + 3*w, 2*w);
    assert(p256_public(profile));
    for (int k = 0; k < point; k++) p[k] = p[w+k];
    memcpy(p + point, sig, 2*w);
    memset(p + point + 2*w, 0, w);
    p256_verify_hash(profile);
    assert(p[point + 3*w] == 1);
  }
  memset(p, 255, 256);
  p[255] = 0x43;
  memset(p + 256, 0, 256);
  p[511] = 2;
  assert(rsa_op(64, 0));
}
#elif defined(TEST_CIPHER)
#include "../src/wasm/cipher.c"
int main(void) {
  byte *p = pq_io();
  // Every byte value in every lane of the parallel AES substitution.
  for (int x = 0; x < 256; x++) {
    byte state[16];
    for (int i = 0; i < 16; i++) state[i] = (byte)(x + 17*i);
    aes_sub_block(state);
    for (int i = 0; i < 16; i++) assert(state[i] == aes_sub((byte)(x + 17*i)));
  }
  memset(p, 42, 2048);
  for (int mode = 0; mode < 3; mode++)
    for (int n = 0; n < 130; n++) {
      int start = mode == 1 ? 56 : 44;
      unsigned char packet[160], original[130];
      memcpy(original, p + start + 7, n);
      assert(ch_transform(mode, 0, 7, n, 3));
      memcpy(packet, p + start + 7 + n, n + 16 + (mode == 2));
      memcpy(p + start + 7, packet, n + 16 + (mode == 2));
      assert(ch_transform(mode, 1, 7, n + 16 + (mode == 2), 0));
      for (int j = 0; j < n; j++)
        assert(original[j] == p[start + 7 + n + 16 + (mode == 2) + j]);
    }
  memset(p, 0, 200);
  for (int width = 16; width <= 32; width += 8) {
    memset(p, 0, 128);
    p[width] = 123;
    assert(aes_wrap(0, 1, width, 1) == 16);
    byte packet[16];
    memcpy(packet, p+width+1, 16);
    memcpy(p+width, packet, 16);
    assert(aes_wrap(1, 1, width, 16) == 1 && p[width+16] == 123);
  }
  memset(p, 0, 200);
  assert(aes128_gcm(0, 0, 16));
  memset(p, 0, 200);
  assert(aes_gcm(0, 0, 64));
  memcpy(p + 44, p + 108, 64);
  memcpy(p + 108, p + 172, 16);
  assert(aes_gcm(1, 0, 80));
}
#else
#error Select a TEST_ family.
#endif
