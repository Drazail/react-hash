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
int main(void) {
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
