// RFC 9106 Argon2id v1.3 block filling. One arena per derivation.
extern byte __heap_base[];
u32 argon_base(void) { return (u32)(uintptr_t)__heap_base; }
int argon_reserve(u32 blocks) {
  if (blocks > 262144)
    return 0;
  u32 pages = (argon_base() + blocks * 1024 + 65535) / 65536;
  u32 current = __builtin_wasm_memory_size(0);
  return pages <= current || __builtin_wasm_memory_grow(0, pages - current) != (size_t)-1;
}
typedef struct {
  u64 w[128];
} argon_block;
#ifdef PORTABLE_JS
// JS has exact 32-bit products through Math.imul. Avoid Binaryen’s general
// 64-by-64 multiply helper in each BlaMka round by splitting into 16-bit halves.
static u64 blamka(u64 x, u64 y) {
  u32 a = (u32)x, b = (u32)y;
  u32 ll = (a & 65535) * (b & 65535), cross = (a >> 16) * (b & 65535) + (ll >> 16);
  u32 mid = (a & 65535) * (b >> 16) + (cross & 65535);
  u32 hi = (a >> 16) * (b >> 16) + (cross >> 16) + (mid >> 16), lo = a * b;
  u32 sum = a + b, low = sum + (lo << 1);
  hi = (hi << 1) + (lo >> 31) + (u32)(x >> 32) + (u32)(y >> 32) + (sum < a) + (low < sum);
  return ((u64)hi << 32) | low;
}
#else
static u64 blamka(u64 x, u64 y) { return x + y + 2ULL * (u32)x * (u32)y; }
#endif
static void argon_mix(u64 *v, int a, int b, int c, int d) {
  v[a] = blamka(v[a], v[b]);
  v[d] = right64(v[d] ^ v[a], 32);
  v[c] = blamka(v[c], v[d]);
  v[b] = right64(v[b] ^ v[c], 24);
  v[a] = blamka(v[a], v[b]);
  v[d] = right64(v[d] ^ v[a], 16);
  v[c] = blamka(v[c], v[d]);
  v[b] = right64(v[b] ^ v[c], 63);
}
static void argon_round(u64 *v) {
  for (int i = 0; i < 4; i++)
    argon_mix(v, i, i + 4, i + 8, i + 12);
  for (int i = 0; i < 4; i++)
    argon_mix(v, i, 4 + (i + 1) % 4, 8 + (i + 2) % 4, 12 + (i + 3) % 4);
}
static void combine(const argon_block *a, const argon_block *b, argon_block *dst, int xor_old) {
  argon_block r, z;
  for (int i = 0; i < 128; i++)
    r.w[i] = z.w[i] = a->w[i] ^ b->w[i];
  for (int i = 0; i < 8; i++)
    argon_round(z.w + 16 * i);
  for (int col = 0; col < 8; col++) {
    u64 v[16];
    for (int row = 0; row < 8; row++) {
      v[2 * row] = z.w[16 * row + 2 * col];
      v[2 * row + 1] = z.w[16 * row + 2 * col + 1];
    }
    argon_round(v);
    for (int row = 0; row < 8; row++) {
      z.w[16 * row + 2 * col] = v[2 * row];
      z.w[16 * row + 2 * col + 1] = v[2 * row + 1];
    }
  }
  for (int i = 0; i < 128; i++)
    dst->w[i] = r.w[i] ^ z.w[i] ^ (xor_old ? dst->w[i] : 0);
}
void argon_segment(u32 blocks, u32 passes, u32 lanes, u32 pass, u32 slice, u32 lane, u32 first, u32 count) {
  if (!lanes || lanes > 16 || blocks < 8 * lanes || blocks > 262144 || blocks % (4 * lanes) ||
      pass >= passes || slice >= 4 || lane >= lanes ||
      (u64)argon_base() + 1024ULL * blocks > 65536ULL * __builtin_wasm_memory_size(0))
    __builtin_trap();
  u32 lane_len = blocks / lanes, seg = lane_len / 4;
  if (first > seg || count > seg - first || (!pass && !slice && first < 2))
    __builtin_trap();
  argon_block *arena = (argon_block *)(uintptr_t)argon_base();
  argon_block zero = {0}, seed = {0}, address;
  int independent = !pass && slice < 2;
  seed.w[0] = pass;
  seed.w[1] = lane;
  seed.w[2] = slice;
  seed.w[3] = blocks;
  seed.w[4] = passes;
  seed.w[5] = 2;
  for (u32 i = first; i < first + count; i++) {
    u32 index = slice * seg + i, prev = index ? index - 1 : lane_len - 1;
    argon_block *previous = &arena[lane * lane_len + prev];
    u64 j;
    if (independent) {
      if (i == first || !(i % 128)) {
        seed.w[6] = i / 128 + 1;
        combine(&zero, &seed, &address, 0);
        combine(&zero, &address, &address, 0);
      }
      j = address.w[i % 128];
    } else
      j = previous->w[0];
    u32 ref_lane = !pass && !slice ? lane : (u32)(j >> 32) % lanes;
    u32 area = (pass ? 3 : slice) * seg;
    area += ref_lane == lane ? i - 1 : (i ? 0 : (u32)-1);
    u64 low = (u32)j;
    u32 relative = area - 1 - (u32)(((low * low >> 32) * area) >> 32);
    u32 start = pass ? ((slice + 1) % 4) * seg : 0;
    u32 ref = (start + relative) % lane_len;
    combine(previous, &arena[ref_lane * lane_len + ref], &arena[lane * lane_len + index], pass != 0);
  }
}
