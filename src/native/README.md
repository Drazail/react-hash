# Native digest streams

[react-hash](../../README.md) · [JavaScript streams](../../docs/core.md#streaming-and-variable-output)

Compile [react_hash.c](react_hash.c) as C11 on little-endian targets with Clang or GCC. Include [react_hash.h](react_hash.h) from C or C++. Use a separate handle for each stream. Distinct handles can be updated concurrently.

```c
#include "react_hash.h"

int sha256_bytes(const void *bytes, size_t count, uint8_t digest[32]) {
    rh_stream *stream = rh_open("SHA-256", -1, NULL, 0);
    if (!stream) return 0;
    int ok = rh_update(stream, bytes, count) && rh_finish(stream, digest, 32);
    rh_close(stream);
    return ok;
}
```

Use the [core selectors](../../docs/core.md#hashing-and-hmac). For Keccak-512, use `keccak`. For HMAC, pass a selector such as `HmacSHA256` and a key pointer. An empty key needs a non-null pointer and length zero.

Pass `-1` for the default length. SHAKE128 and SHAKE256 require a byte count. BLAKE2 and BLAKE3 accept an optional count.

Call `rh_update` for each chunk. Use `rh_length` to size the output buffer. Call `rh_finish` once with that exact size. Always release the handle with `rh_close`, including on error.
