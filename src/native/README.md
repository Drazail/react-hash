# Native digest streams

Compile `react_hash.c` as C11 on little-endian targets with Clang or GCC. Include `react_hash.h` from C or C++. A handle belongs to one call. Distinct handles can be updated concurrently.

```c
rh_stream *s = rh_open("SHA-256", -1, NULL, 0);
uint8_t digest[32];
int ok = s && rh_update(s, bytes, count) && rh_finish(s, digest, sizeof digest);
rh_close(s);
```

Use the engine's digest or HMAC selector. A null key selects a digest. An empty HMAC key needs a non-null pointer with length zero. Pass an explicit output length for SHAKE and an optional length for BLAKE2/3. Read the required buffer size with `rh_length`. `rh_finish` accepts the exact size once. `rh_close` clears the context on every exit. The C API and sources ship under the package license.
