# Algorithm imports

[react-hash](../README.md) · [React hooks](hooks.md) · [Core API](core.md)

Use `react-hash/<path>` for functions and `react-hash/hooks/<path>` for hooks. Import only the algorithms you use.

```js
import { sha256 } from "react-hash/sha256";
import { hmacSha256 } from "react-hash/hmac-sha256";
import { randomBytes } from "react-hash/random";
import { encodeBytes } from "react-hash/codecs";

const message = Uint8Array.of(97, 98, 99);
const digest = encodeBytes(await sha256(message), "hex");
const tag = await hmacSha256(message, randomBytes(32));
```

## Digests and HMAC

[Digest hooks](hooks.md#hash-bytes) return `[digest, setMessage]`. HMAC hooks are [actions](hooks.md#action-hooks). For example, call `const [mac] = useHmacSha256()` in your component, then `await mac(message, key)` in an event handler.

| Path | Core call | Hook |
| --- | --- | --- |
| `md5` | `await md5(message)` | `useMd5(message)` |
| `sha1` | `await sha1(message)` | `useSha1(message)` |
| `sha224` | `await sha224(message)` | `useSha224(message)` |
| `sha256` | `await sha256(message)` | `useSha256(message)` |
| `sha384` | `await sha384(message)` | `useSha384(message)` |
| `sha512` | `await sha512(message)` | `useSha512(message)` |
| `sha512-224` | `await sha512_224(message)` | `useSha512_224(message)` |
| `sha512-256` | `await sha512_256(message)` | `useSha512_256(message)` |
| `keccak512` | `await keccak512(message)` | `useKeccak512(message)` |
| `sha3-224` | `await sha3_224(message)` | `useSha3_224(message)` |
| `sha3-256` | `await sha3_256(message)` | `useSha3_256(message)` |
| `sha3-384` | `await sha3_384(message)` | `useSha3_384(message)` |
| `sha3-512` | `await sha3_512(message)` | `useSha3_512(message)` |
| `ripemd160` | `await ripemd160(message)` | `useRipemd160(message)` |
| `blake2s` | `await blake2s(message, 32)` | `useBlake2s(message, 32)` |
| `blake2b` | `await blake2b(message, 32)` | `useBlake2b(message, 32)` |
| `blake3` | `await blake3(message, 32)` | `useBlake3(message, 32)` |
| `shake128` | `await shake128(message, 32)` | `useShake128(message, 32)` |
| `shake256` | `await shake256(message, 32)` | `useShake256(message, 32)` |
| `hmac-md5` | `await hmacMd5(message, key)` | `useHmacMd5()` |
| `hmac-sha1` | `await hmacSha1(message, key)` | `useHmacSha1()` |
| `hmac-sha224` | `await hmacSha224(message, key)` | `useHmacSha224()` |
| `hmac-sha256` | `await hmacSha256(message, key)` | `useHmacSha256()` |
| `hmac-sha384` | `await hmacSha384(message, key)` | `useHmacSha384()` |
| `hmac-sha512` | `await hmacSha512(message, key)` | `useHmacSha512()` |
| `hmac-keccak512` | `await hmacKeccak512(message, key)` | `useHmacKeccak512()` |
| `hmac-sha3-256` | `await hmacSha3_256(message, key)` | `useHmacSha3_256()` |
| `hmac-sha3-512` | `await hmacSha3_512(message, key)` | `useHmacSha3_512()` |
| `hmac-ripemd160` | `await hmacRipemd160(message, key)` | `useHmacRipemd160()` |

## Other algorithms

The [action hook reference](hooks.md#action-hook-reference) lists each hook and its arguments. A fixed profile omits the algorithm argument.

- [Custom hashes and MACs](core.md#streaming-and-variable-output) — `cshake128`, `cshake256`, `kmac128`, `kmac256`.
- [Key derivation and passwords](core.md#key-derivation-and-password-records) — `hkdf-sha256`, `hkdf-sha384`, `hkdf-sha512`, `pbkdf2`, `pbkdf2-sha256`, `pbkdf2-sha384`, `pbkdf2-sha512`, `argon2id`.
- [Encryption](encryption.md) — `aes128-gcm`, `aes256-gcm`, `chacha20-poly1305`, `xchacha20-poly1305`, `aes-kw`, `aes-kwp`, `aes-wrap`, `secretstream`.
- [Elliptic curves and key formats](public-keys.md) — `x25519`, `ed25519`, `p256`, `p384`, `p521`, `key-formats`.
- [RSA](public-keys.md#rsa) — `rs256`, `rsa-pss`, `ps256`, `ps384`, `ps512`, `rsa-oaep-256`.
- [Post-quantum algorithms](public-keys.md#post-quantum-algorithms) — `ml-kem768`, `ml-dsa65`, `slh-dsa-shake128s`.
- [HPKE](public-keys.md#recipient-encryption-hpke) — `hpke` accepts a suite. Use `hpke-<lowercase suite>` to bind one, as in `react-hash/hpke-p-256-hkdf-sha256-aes-128-gcm`.
- [Encoding and randomness](core.md#hashing-and-hmac) — `codecs`, `random`.

## Fixed and selectable profiles

```js
import { pbkdf2 } from "react-hash/pbkdf2-sha256";
import { randomBytes } from "react-hash/random";

const salt = randomBytes(16);
const derive = (password, iterations) => pbkdf2(password, salt, { iterations, length: 32 });
```

The equivalent `react-hash/pbkdf2` call takes `{ prf: "HMAC-SHA256", iterations, length: 32 }`. Both hook paths export `usePbkdf2`.
