#include <stddef.h>
#include <stdint.h>
typedef uint8_t byte;
typedef uint32_t u32;
typedef uint64_t u64;
void *memcpy(void *dest, const void *src, size_t n) {
  byte *d = dest;
  const byte *s = src;
  for (size_t i = 0; i < n; i++)
    d[i] = s[i];
  return dest;
}
void *memset(void *dest, int c, size_t n) {
  byte *d = dest;
  for (size_t i = 0; i < n; i++)
    d[i] = c;
  return dest;
}
extern byte __heap_base[], __stack_low[], __stack_high[];
u32 pq_stack_low(void) { return (uintptr_t)__stack_low; }
u32 pq_stack_high(void) { return (uintptr_t)__stack_high; }
byte *pq_io(void) { return __heap_base; }
int pq_reserve(u32 size) {
  u64 end = (u64)(uintptr_t)pq_io() + size;
  if (end > 0x7fffffff)
    return 0;
  u32 pages = (end + 65535) / 65536, current = __builtin_wasm_memory_size(0);
  return pages <= current || __builtin_wasm_memory_grow(0, pages - current) != (size_t)-1;
}
