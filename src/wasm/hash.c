// Freestanding SHA-512 (FIPS 180-4) and Keccak-f[1600] for Keccak and SHA-3.
// JS supplies complete padded blocks. One instance serves one synchronous call at a time.
typedef unsigned long long u64;
typedef unsigned char byte;
static byte input[73728], output[64];
static u64 state[25];
#include "../native/wide-blocks.h"

byte *reset(int profile) {
  const u64 *iv = profile == 224 ? initial224 : profile == 256 ? initial256 : profile == 384 ? initial384 : initial;
  for (int i = 0; i < 25; i++) state[i] = profile != 1 && i < 8 ? iv[i] : 0;
  return input;
}
void absorb(unsigned rate, unsigned length) {
  if (rate == 1) rate = 72; // Earlier binaries selected Keccak-512 with a boolean.
  if (rate && rate != 72 && rate != 104 && rate != 136 && rate != 144 && rate != 168) __builtin_trap();
  unsigned size = rate ? rate : 128;
  if (length > sizeof(input) || length % size) __builtin_trap();
  for (unsigned i = 0; i < length; i += size) {
    if (rate) keccak(state, input+i, rate); else sha512(state, input+i);
  }
}
byte *digest(int is_keccak) {
  for (int i = 0; i < 64; i++)
    output[i] = (byte)(state[i/8] >> (8*(is_keccak ? i%8 : 7-i%8)));
  return output;
}

// wasm32 stores the Keccak lanes in the little-endian byte order of FIPS 202.
byte *squeeze(unsigned advance) {
  if (advance) keccak(state, input, 0);
  return (byte *)state;
}

// Clear persistent state once the adapter has copied the digest out.
void clear(void) {
  for (unsigned i = 0; i < 25; i++) state[i] = 0;
  for (unsigned i = 0; i < sizeof(output); i++) output[i] = 0;
}
