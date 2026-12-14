// Package-owned portable digest kernels for little-endian wasm32.
// RFC 7693, the BLAKE3 specification and the RIPEMD-160 specification.
#include <stddef.h>
#include <stdint.h>

typedef uint8_t byte;
typedef uint32_t u32;
typedef uint64_t u64;
enum { RIPEMD160 = 1, BLAKE2S, BLAKE2B, BLAKE3, MD5, SHA1, SHA224, SHA256 };
enum { CHUNK_START = 1, CHUNK_END = 2, PARENT = 4, ROOT = 8 };
enum { CAPACITY = 65536 };

void *memcpy(void *dest, const void *src, size_t n) {
  byte *d = dest;
  const byte *s = src;
  for (size_t i = 0; i < n; ++i)
    d[i] = s[i];
  return dest;
}
void *memset(void *dest, int value, size_t n) {
  byte *d = dest;
  for (size_t i = 0; i < n; ++i)
    d[i] = (byte)value;
  return dest;
}

#include "../native/digest-blocks.h"

static digest_state ctx;
static byte transfer[CAPACITY];

byte *begin(u32 profile, u32 length) {
  digest_begin(&ctx, profile, length);
  return transfer;
}
void update(u32 n) { digest_update(&ctx, transfer, n); }
void finish(void) { digest_finish(&ctx); }
void read_output(u32 n) { digest_read(&ctx, transfer, n); }
// Precompute SHA-256 after each HMAC pad. The JS adapter reduces long keys.
static u32 inner_seed[8], outer_seed[8];
void seed_prf(u32 length) {
  if (length > 64)
    __builtin_trap();
  byte pad[64];
  for (u32 i = 0; i < 64; i++)
    pad[i] = (i < length ? transfer[i] : 0) ^ 0x36;
  __builtin_memcpy(inner_seed, iv32, 32);
  classic_compress(SHA256, inner_seed, pad);
  for (int i = 0; i < 64; i++)
    pad[i] ^= 0x36 ^ 0x5c;
  __builtin_memcpy(outer_seed, iv32, 32);
  classic_compress(SHA256, outer_seed, pad);
}
// transfer[0..31] is U, transfer[32..63] is the running PBKDF2 XOR.
void fold_prf(u32 rounds) {
  byte block[64] = {0};
  __builtin_memcpy(block, transfer, 32);
  block[32] = 0x80;
  block[62] = 3; // (64 + 32) * 8 = 768 bits
  for (u32 i = 0; i < rounds; i++) {
    u32 h[8];
    __builtin_memcpy(h, inner_seed, 32);
    classic_compress(SHA256, h, block);
    for (int j = 0; j < 8; j++)
      h[j] = __builtin_bswap32(h[j]);
    __builtin_memcpy(block, h, 32);
    __builtin_memcpy(h, outer_seed, 32);
    classic_compress(SHA256, h, block);
    for (int j = 0; j < 8; j++)
      h[j] = __builtin_bswap32(h[j]);
    __builtin_memcpy(block, h, 32);
    for (int j = 0; j < 32; j++)
      transfer[32 + j] ^= block[j];
  }
  __builtin_memcpy(transfer, block, 32);
}
void clear_prf(void) {
  memset(inner_seed, 0, sizeof(inner_seed));
  memset(outer_seed, 0, sizeof(outer_seed));
}
void clear_ctx(void) { memset(&ctx, 0, sizeof(ctx)); }
#include "argon2.h"
#include "curve25519.h"
