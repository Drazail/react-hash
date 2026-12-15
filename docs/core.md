# React-free core

[react-hash](../README.md) · [Algorithm imports](algorithms.md) · [Encryption](encryption.md) · [Public keys](public-keys.md)

Use the same engine in a script, worker, server, or mobile app. The core has no runtime dependencies. The root `react-hash` entry also re-exports the core functions for React users.

| Import | Use |
| --- | --- |
| `react-hash/core` | Hashes, MACs, KDFs, keys, signatures, HPKE, authenticated streams |
| `react-hash/<algorithm>` | Individual algorithm or profile |
| `react-hash/aead` | Authenticated encryption and decryption |
| `react-hash/core/wasm`, `react-hash/aead/wasm` | Optional Wasm with a first-party JavaScript fallback |
| `react-hash/crypto-react` | Legacy algorithm functions, WordArrays, and encoders |

Run each example separately with this setup.

```js
import * as core from "react-hash/core";

const message = core.decodeBytes("hello", "utf8");
```

## Hashing and HMAC

```js
const digest = await core.JSHash("hello", core.CONSTANTS.HashAlgorithms.sha256);
const secret = core.encodeBytes(core.randomBytes(32), "base64");
const tag = await core.JSHmac("hello", secret, core.CONSTANTS.HmacAlgorithms.HmacSHA256);
const tags = await core.JSHmacBatch(["first", "second"], secret, "HmacSHA256");
```

String functions return lowercase hex. Batches preserve input order.

**Digests** · `MD5`, `SHA-1`, `SHA-224`, `SHA-256`, `SHA-384`, `SHA-512`, `SHA-512/224`, `SHA-512/256`, `SHA3-224`, `SHA3-256`, `SHA3-384`, `SHA3-512`, `RIPEMD-160`, `BLAKE2s`, `BLAKE2b`, `BLAKE3`. Use MD5 and SHA-1 only for legacy compatibility. Both `keccak` and legacy `SHA3` select Keccak-512.

**HMACs** · `HmacMD5`, `HmacSHA1`, `HmacSHA224`, `HmacSHA256`, `HmacSHA384`, `HmacSHA512`, `HmacRIPEMD160`, `HMAC-SHA3-256`, `HMAC-SHA3-512`. Legacy `HmacSHA3` selects HMAC-Keccak-512. Calls using the legacy `MD2`, `HmacKeccak` and `PBEwithHmac*` constants reject.

```js
const key = core.randomBytes(32);
const bytes = await core.digestBytes(message, "SHA-256");
const hex = core.encodeBytes(bytes, "hex");
const mac = await core.hmacBytes(message, key, "HMAC-SHA3-256");
const valid = await core.verifyHmac(message, key, "HMAC-SHA3-256", mac);
```

Binary inputs accept `ArrayBuffer` or any view over its exact byte range. Encodings are `utf8`, `hex`, padded `base64` and unpadded `base64url`. Malformed encodings throw. HMAC verification requires the full tag and returns `false` for a mismatch. Positive `randomBytes` lengths require OS-backed entropy from Node or the host's `crypto.getRandomValues`, including on React Native.

### Streaming and variable output

```js
await core.digestBytes(message, "BLAKE2b", { outputLength: 32 });
await core.xofBytes(message, "SHAKE256", 64);
await core.digestStream([message, message], "BLAKE3", { outputLength: 64 });

const custom = core.decodeBytes("my-app", "utf8");
const key = core.randomBytes(32);
await core.cshake128(message, 32, undefined, custom);
await core.cshake256(message, 64, undefined, custom);
await core.kmac128(key, message, 32, custom);
await core.kmac256(key, message, 64, custom);
```

Lengths count bytes. BLAKE2s accepts 1–32 and BLAKE2b accepts 1–64. BLAKE3 defaults to 32. SHAKE128/256 require an explicit output length. Streams accept sync or async byte iterables and an optional abort `signal`. cSHAKE with empty function name and customization produces SHAKE output.

For C and C++ integrations, see [native digest and HMAC streams](../src/native/README.md).

## Key derivation and password records

```js
const material = core.randomBytes(32);
const salt = core.randomBytes(16);
const info = core.decodeBytes("session key", "utf8");
await core.hkdfSha256(material, salt, info, 32);
await core.hkdfSha384(material, salt, info, 48);
await core.hkdfSha512(material, salt, info, 64);
```

```js
async function derivePasswordKeys(passwordBytes, salt, iterations) {
  const derived = await core.pbkdf2(passwordBytes, salt, { prf: "HMAC-SHA256", iterations, length: 32 });
  const memoryHard = await core.argon2id(passwordBytes, salt, { memoryKiB: 65536, passes: 3, lanes: 1, length: 32 });
  return { derived, memoryHard };
}

const register = passwordBytes => core.hashPassword(passwordBytes);

async function verifyLogin(passwordBytes, storedRecord) {
  const valid = await core.verifyPassword(passwordBytes, storedRecord);
  return { valid, rehash: valid && core.passwordNeedsRehash(storedRecord) };
}
```

PBKDF2 also accepts `HMAC-SHA384` and `HMAC-SHA512`. Argon2id v19 password records default to a random 16-byte salt, 65,536 KiB, three passes, one lane and a 32-byte tag. Verification accepts up to 262,144 KiB, ten passes and sixteen lanes. Malformed records reject.

## Optional WebAssembly

```js
import { digestBytes } from "react-hash/core/wasm";
import { generateKey, encrypt, decrypt } from "react-hash/aead/wasm";

await digestBytes(message, "SHA3-256");
const key = generateKey("AES-256-GCM");
await decrypt("AES-256-GCM", key, await encrypt("AES-256-GCM", key, message));
```

To mix backends, import the optional functions from the ordinary AEAD entry.

```js
import { generateKey, encryptWasm, decryptWasm } from "react-hash/aead";

const key = generateKey("AES-128-GCM");
const packet = await encryptWasm("AES-128-GCM", key, message);
await decryptWasm("AES-128-GCM", key, packet);
```

Both optional entries fall back to package-owned JavaScript.
