# Building the cryptography modules

`hash.c` implements SHA-512 and the Keccak permutation for Keccak-512 and the four fixed-length SHA-3 digests. The optional JS entry supplies each profile's padding, copies whole blocks in transfers of at most 73,728 bytes and instantiates the module on demand. Rebuild the checked-in binary from this directory with Zig 0.14.1 (Clang), then run the package tests.

```sh
zig cc --target=wasm32-freestanding -O3 -nostdlib -fno-builtin \
  -Wl,--no-entry,--export-memory,--export=reset,--export=absorb,--export=digest,--export=squeeze,--export=clear,--strip-all \
  hash.c -o hash.wasm
```

From the repository root, rebuild the digest/KDF/25519, AEAD, P-256/P-384/P-521/RSA and post-quantum modules with Zig 0.14.1 and Binaryen 123. The second argument is the Binaryen npm distribution's `bin/wasm2js` executable. The build uses `wasm-dis` from the same directory to check that the compiled ML-KEM paths contain no integer division or remainder. It also checks the generated portable JavaScript. The portable JS uses the same package-owned C sources and the package's 32-bit Keccak permutation. The toolchain is build-only.

```sh
node scripts/build-digests.cjs /path/to/zig /path/to/binaryen/bin/wasm2js
npm run build
npm run test:release
```

The native smoke harness supports `TEST_CIPHER`, `TEST_DIGESTS`, `TEST_PUBLICKEY` and `TEST_PQ`. Select one family per build. The digest fixture uses a low-address arena to exercise the wasm32 ABI on native Linux.

```sh
zig cc -target x86_64-linux-musl -static -fno-pie -no-pie -O2 -fno-builtin \
  -fsanitize=undefined -fsanitize-trap=undefined -DTEST_PUBLICKEY \
  scripts/test-native-kernels.c -o /tmp/react-hash-publickey-test
/tmp/react-hash-publickey-test
```
