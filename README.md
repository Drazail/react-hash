# react-hash

<table align="right">
  <tr><th align="left">Table of contents</th></tr>
  <tr><td>
    <a href="#per-algorithm-imports">Per-algorithm imports</a><br>
    <a href="#react-hooks">React hooks</a><br>
    <a href="#action-hooks">Action hook reference</a><br>
    <a href="#advanced-react-free-core">Advanced: React-free core</a><br>
    <a href="#compatibility">Compatibility</a><br>
    <a href="#migration-guide">Migration guide</a><br>
    <a href="#agent-skill">Agent skill</a>
  </td></tr>
</table>

Cryptography hooks for React, backed by a first-party engine you can use independently in Node.js, browsers, and React Native.

```sh
npm install react-hash
```

Hooks support React 18.2+ within 18.x and React 19.x. React is the package’s only optional peer.

<br clear="right">

## Per-algorithm imports

Use `react-hash/<path>` for functions and `react-hash/hooks/<path>` for the matching hooks. Each entry selects the implementations its profile needs.

```js
import { sha256 } from "react-hash/sha256";
import { hmacSha256 } from "react-hash/hmac-sha256";
import { randomBytes } from "react-hash/random";
import { pbkdf2 } from "react-hash/pbkdf2-sha256";

const digest = await sha256(message);
const tag = await hmacSha256(message, randomBytes(32));
const derive = (password, salt, iterations) => pbkdf2(password, salt, { iterations, length: 32 });
```

<details>
<summary>Fixed digest and HMAC calls by import path</summary>

Digest hooks return `[digest, setMessage]`. For each HMAC hook, call `const [mac] = useHmacSha256()` in your component, then `await mac(message, key)` in a handler.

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

</details>

- **Custom hashes and MACs** · `cshake128`, `cshake256`, `kmac128`, `kmac256`. See [streaming and variable output](#streaming-and-variable-output).
- **Key derivation** · `hkdf-sha256`, `hkdf-sha384`, `hkdf-sha512`, `pbkdf2`, `pbkdf2-sha256`, `pbkdf2-sha384`, `pbkdf2-sha512`, `argon2id`. A fixed PBKDF2 import takes `(password, salt, { iterations, length })`.
- **Encryption** · `aes128-gcm`, `aes256-gcm`, `chacha20-poly1305`, `xchacha20-poly1305`, `aes-kw`, `aes-kwp`, `aes-wrap`, `secretstream`. Fixed encryption and wrapping imports omit the profile argument.
- **Public keys** · `x25519`, `ed25519`, `p256`, `p384`, `p521`, `rs256`, `rsa-pss`, `ps256`, `ps384`, `ps512`, `rsa-oaep-256`, `ml-kem768`, `ml-dsa65`, `slh-dsa-shake128s`. Use the named operations shown above for each family. The `ps256`, `ps384` and `ps512` imports bind the PSS profile for key generation, signing and verification.
- **HPKE** · `hpke` accepts a suite. Use `hpke-<lowercase suite>` to bind any supported suite, e.g. `react-hash/hpke-p-256-hkdf-sha256-aes-128-gcm`. The fixed operations omit the suite argument.
- **Utilities** · `codecs`, `random`, `key-formats`.

## React hooks

### Hash text as it changes

```jsx
import { useHash } from "react-hash";

function HashText() {
  const [digest, , setMessage] = useHash("SHA-256", "");
  return (
    <label>
      Message <input onChange={event => setMessage(event.target.value)} />
      <output>{digest ?? "Computing…"}</output>
    </label>
  );
}
```

`useHash` and `useHmac` return lowercase hex. The result is `undefined` until the current request succeeds. Initial arguments apply on mount. Use the returned setters for later changes.

```jsx
import { useHmac } from "react-hash";

function useMessageTag(initialText, initialSecret) {
  const [tag, setAlgorithm, setText, setSecret] = useHmac("HmacSHA256", initialText, initialSecret);
  return { tag, setAlgorithm, setText, setSecret };
}
```

`useHash()` defaults to MD5 and `"hello World"`. `useHmac` requires a secret, supplied initially or through `setSecret`. Earlier versions used the public default `"SecretKey"` when omitted. Verify old tags with their original key and use a private key for new tags.

### Hash bytes

```jsx
import { useSha256 } from "react-hash/hooks/sha256";
import { useDigestBytes, useXofBytes } from "react-hash";

function useMessageDigests(initialBytes) {
  const [sha256, setMessage] = useSha256(initialBytes);
  const [blake, setHash, setInput, setSize] = useDigestBytes("BLAKE3", initialBytes, 32);
  const [shake, setXof, setXofInput, setLength] = useXofBytes("SHAKE256", initialBytes, 64);
  return { sha256, setMessage, blake, setHash, setInput, setSize, shake, setXof, setXofInput, setLength };
}
```

A computed digest is a `Uint8Array`. An omitted message leaves it `undefined`. An empty view hashes zero bytes. Pass a new view when the bytes change. `useDigestBytes` defaults to SHA-256 and accepts an output length for BLAKE2 or BLAKE3. `useXofBytes` defaults to SHAKE256 with 32 output bytes.

### Action hooks

Action hooks return `[run, pending, error]`. Call `run` from an event handler. Each call returns its own promise. The latest invocation controls the displayed status.

```jsx
import { useEncrypt } from "react-hash/hooks/aes128-gcm";

function EncryptButton({ aesKey, message, onPacket, onError }) {
  const [encrypt, pending, error] = useEncrypt();
  return (
    <>
      <button disabled={pending} onClick={() => encrypt(aesKey, message).then(onPacket, onError)}>
        Encrypt
      </button>
      {error && <output>{String(error)}</output>}
    </>
  );
}
```

Here `aesKey` is a 16-byte key and `message` is a byte view. The import fixes the AES-128-GCM profile. Importing `useEncrypt` from `react-hash` takes the profile as its first argument, e.g. `await encrypt("AES-128-GCM", aesKey, message)`.

<details>
<summary>Action hooks and example calls</summary>

Import these hooks from `react-hash`. In a component, take the first tuple item, e.g. `const [run] = useVerifyHmac()`, then call it as shown. Keys and signatures belong to the selected algorithm. The [advanced examples](#advanced-react-free-core) show how to create them and close handles, streams, and HPKE contexts.

| Hook | Example call |
| --- | --- |
| `useHmacBatch()` | `await run(["a", "b"], secret, "HmacSHA256")` |
| `useHmacBytes()` | `await run(message, key, "HMAC-SHA3-256")` |
| `useVerifyHmac()` | `await run(message, key, "HMAC-SHA3-256", tag)` |
| `useDigestStream()` | `await run(chunks, "SHA-256")` |
| `useCshake128()`, `useCshake256()` | `await run(message, 32, undefined, customization)` |
| `useKmac128()`, `useKmac256()` | `await run(key, message, 32, customization)` |
| `useEncodeBytes()` | `await run(message, "hex")` |
| `useDecodeBytes()` | `await run("6869", "hex")` |
| `useRandomBytes()` | `await run(32)` |
| `useHkdfSha256()`, `useHkdfSha384()`, `useHkdfSha512()` | `await run(material, salt, info, 32)` |
| `usePbkdf2()` | `await run(password, salt, { prf: "HMAC-SHA256", iterations, length: 32 })` |
| `useArgon2id()` | `await run(password, salt, { memoryKiB: 65536, passes: 3, lanes: 1, length: 32 })` |
| `useHashPassword()` | `await run(password)` |
| `useVerifyPassword()` | `await run(password, record)` |
| `usePasswordNeedsRehash()` | `await run(record)` |
| `useGenerateKey()` | `await run("AES-128-GCM")` |
| `useEncrypt()`, `useEncryptWasm()` | `await run("AES-128-GCM", key, message, aad)` |
| `useDecrypt()`, `useDecryptWasm()` | `await run("AES-128-GCM", key, packet, aad)` |
| `usePrepareAesGcmKey()` | `await run("AES-128-GCM", key)` |
| `useAesWrapKey()` | `await run("AES-KW", wrappingKey, key)` |
| `useAesUnwrapKey()` | `await run("AES-KW", wrappingKey, wrapped)` |
| `useCreateSecretStreamPush()` | `await run(key)` |
| `useCreateSecretStreamPull()` | `await run(key, header)` |
| `useExportSpki()` | `await run("P-256", publicKey)` |
| `useImportSpki()` | `await run("P-256", publicDer)` |
| `useExportPkcs8()` | `await run("P-256", privateKey)` |
| `useImportPkcs8()` | `await run("P-256", privateDer)` |
| `useP256SignatureToDer()` | `await run(signature)` |
| `useP256SignatureFromDer()` | `await run(der)` |
| `useGenerateX25519KeyPair()`, `useGenerateEd25519KeyPair()`, `useGenerateP256KeyPair()`, `useGenerateP384KeyPair()`, `useGenerateP521KeyPair()` | `await run()` |
| `useX25519PublicKey()`, `useEd25519PublicKey()`, `useP256PublicKey()`, `useP384PublicKey()`, `useP521PublicKey()` | `await run(privateKey)` |
| `useX25519()`, `useP256Agree()`, `useP384Agree()`, `useP521Agree()` | `await run(privateKey, peerPublicKey)` |
| `useEd25519Sign()`, `useP256Sign()`, `useP384Sign()`, `useP521Sign()` | `await run(privateKey, message)` |
| `useEd25519Verify()`, `useP256Verify()`, `useP384Verify()`, `useP521Verify()` | `await run(publicKey, message, signature)` |
| `useGenerateRsaKeyPair()` | `await run("PS384", 3072)` |
| `useRsaPssSign()` | `await run(privateJwk, message, "PS384")` |
| `useRsaPssVerify()` | `await run(publicJwk, message, signature, "PS384")` |
| `useRs256Verify()` | `await run(publicJwk, signingInput, signature)` |
| `useRsaOaepEncrypt()` | `await run(publicJwk, message, label)` |
| `useRsaOaepDecrypt()` | `await run(privateJwk, ciphertext, label)` |
| `useGenerateHpkeKeyPair()` | `await run(suite)` |
| `useSetupHpkeSender()` | `await run(suite, publicKey, info)` |
| `useSetupHpkeRecipient()` | `await run(suite, privateKey, enc, info)` |
| `useHpkeSeal()` | `await run(suite, publicKey, message, info, aad)` |
| `useHpkeOpen()` | `await run(suite, privateKey, packet, info, aad)` |
| `useGenerateMlKem768KeyPair()`, `useGenerateMlDsa65KeyPair()`, `useGenerateSlhDsaShake128sKeyPair()` | `await run()` |
| `useMlKem768Encapsulate()` | `await run(publicKey)` |
| `useMlKem768Decapsulate()` | `await run(privateKey, ciphertext)` |
| `useMlDsa65Sign()`, `useSlhDsaShake128sSign()` | `await run(privateKey, message, context)` |
| `useMlDsa65Verify()`, `useSlhDsaShake128sVerify()` | `await run(publicKey, message, signature, context)` |
| `useCryptoReactHash()` | `await run("hello", HashAlgorithms.SHA256, Encoders.hex)` |
| `useCryptoReactHmac()` | `await run("hello", secret, HmacAlgorithms.HmacSHA256, Encoders.hex)` |

</details>

### Hook imports and optional Wasm

- Use `react-hash/hooks/<algorithm>` for a fixed algorithm and `react-hash/hooks/<hookName>` for an individual named hook, such as `react-hash/hooks/useVerifyHmac`. See [per-algorithm imports](#per-algorithm-imports) for paths and signatures.
- Use `react-hash/hooks/wasm` for the root hook signatures with optional WebAssembly acceleration. Unsupported operations use the package’s JavaScript implementation.
- Use `useCryptoAction(fn)` to wrap another callable. A stable function keeps the returned action stable across renders.

```jsx
import { useDecrypt } from "react-hash/hooks/wasm";
import { useCryptoAction } from "react-hash";
import { Encoders } from "react-hash/crypto-react";

function usePacketReader() {
  const [decrypt] = useDecrypt();
  const [parseHex] = useCryptoAction(Encoders.hex.parse);
  return { open: (key, packet) => decrypt("AES-128-GCM", key, packet), parseHex };
}
```

## Advanced: React-free core

Use the same engine in a script, worker, server, or mobile app. The core has no runtime dependencies. The root `react-hash` entry also re-exports the core functions for React users.

| Import | Use |
| --- | --- |
| `react-hash/core` | Hashes, MACs, KDFs, keys, signatures, HPKE, authenticated streams |
| `react-hash/<algorithm>` | Individual algorithm or profile |
| `react-hash/aead` | Authenticated encryption and decryption |
| `react-hash/core/wasm`, `react-hash/aead/wasm` | Optional Wasm with a first-party JavaScript fallback |
| `react-hash/crypto-react` | Legacy algorithm functions, WordArrays, and encoders |

The examples below share this setup.

```js
import * as core from "react-hash/core";

const message = core.decodeBytes("hello", "utf8");
const aad = core.decodeBytes("record-v1", "utf8");
```

### Hashing and HMAC

```js
const digest = await core.JSHash("hello", core.CONSTANTS.HashAlgorithms.sha256);
const tag = await core.JSHmac("hello", "secret", core.CONSTANTS.HmacAlgorithms.HmacSHA256);
const tags = await core.JSHmacBatch(["first", "second"], "secret", "HmacSHA256");
```

String functions return lowercase hex. Batches preserve input order.

**Digests** · `MD5`, `SHA-1`, `SHA-224`, `SHA-256`, `SHA-384`, `SHA-512`, `SHA-512/224`, `SHA-512/256`, `SHA3-224`, `SHA3-256`, `SHA3-384`, `SHA3-512`, `RIPEMD-160`, `BLAKE2s`, `BLAKE2b`, `BLAKE3`. Both `keccak` and legacy `SHA3` select Keccak-512.

**HMACs** · `HmacMD5`, `HmacSHA1`, `HmacSHA224`, `HmacSHA256`, `HmacSHA384`, `HmacSHA512`, `HmacRIPEMD160`, `HMAC-SHA3-256`, `HMAC-SHA3-512`. Legacy `HmacSHA3` selects HMAC-Keccak-512. Calls using the legacy `MD2`, `HmacKeccak` and `PBEwithHmac*` constants reject.

```js
const key = core.randomBytes(32);
const bytes = await core.digestBytes(message, "SHA-256");
const hex = core.encodeBytes(bytes, "hex");
const mac = await core.hmacBytes(message, key, "HMAC-SHA3-256");
const valid = await core.verifyHmac(message, key, "HMAC-SHA3-256", mac);
```

Binary inputs accept `ArrayBuffer` or any view over its exact byte range. Encodings are `utf8`, `hex`, padded `base64` and unpadded `base64url`. Malformed encodings throw. HMAC verification requires the full tag and returns `false` for a mismatch. Positive `randomBytes` lengths require OS-backed entropy from Node or the host's `crypto.getRandomValues`, including on React Native.

#### Streaming and variable output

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

### Key derivation and password records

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

### AES key wrapping

```js
const kek = core.randomBytes(32);
const wrapped = await core.aesWrapKey("AES-KW", kek, core.randomBytes(32));
const recoveredKey = await core.aesUnwrapKey("AES-KW", kek, wrapped);
```

Wrapping keys can be 16, 24 or 32 bytes. `AES-KW` accepts key material of at least 16 bytes in multiples of eight. Use `AES-KWP` for other nonempty lengths. Unwrapping rejects on integrity failure.

### Signatures and key agreement

```js
const signer = await core.generateEd25519KeyPair();
const publicKey = await core.ed25519PublicKey(signer.privateKey);
const signature = await core.ed25519Sign(signer.privateKey, message);
await core.ed25519Verify(publicKey, message, signature);

const alice = await core.generateX25519KeyPair();
const bob = await core.generateX25519KeyPair();
const peer = await core.x25519PublicKey(bob.privateKey);
const shared = await core.x25519(alice.privateKey, peer);
```

Ed25519 uses a 32-byte private seed. NIST curves use uncompressed SEC1 public keys and fixed-width `r || s` signatures. Choose one row for both peers.

```js
const curves = [
  [core.generateP256KeyPair, core.p256PublicKey, core.p256Agree, core.p256Sign, core.p256Verify],
  [core.generateP384KeyPair, core.p384PublicKey, core.p384Agree, core.p384Sign, core.p384Verify],
  [core.generateP521KeyPair, core.p521PublicKey, core.p521Agree, core.p521Sign, core.p521Verify],
];
const [generate, publicFromPrivate, agree, sign, verify] = curves[1]; // ES384
const alice = await generate(), bob = await generate();
const shared = await agree(alice.privateKey, bob.publicKey);
const signature = await sign(alice.privateKey, message);
await verify(await publicFromPrivate(alice.privateKey), message, signature);
```

#### Key and signature formats

```js
const pair = await core.generateP256KeyPair();
const publicDer = core.exportSpki("P-256", pair.publicKey);
const privateDer = core.exportPkcs8("P-256", pair.privateKey);
const publicKey = core.importSpki("P-256", publicDer);
const privateKey = core.importPkcs8("P-256", privateDer);
const der = core.p256SignatureToDer(await core.p256Sign(privateKey, message));
await core.p256Verify(publicKey, message, core.p256SignatureFromDer(der));
```

SPKI and PKCS#8 support Ed25519, X25519, P-256, P-384 and P-521. NIST curve imports validate point membership, private scalar range and any embedded public key against its private scalar. Signature conversion helpers accept P-256.

#### RSA

```js
const signing = await core.generateRsaKeyPair("PS384", 3072);
const signature = await core.rsaPssSign(signing.privateKey, message, "PS384");
await core.rsaPssVerify(signing.publicKey, message, signature, "PS384");

const recipient = await core.generateRsaKeyPair("RSA-OAEP-256", 3072);
const ciphertext = await core.rsaOaepEncrypt(recipient.publicKey, message, aad);
await core.rsaOaepDecrypt(recipient.privateKey, ciphertext, aad);

// For an existing RS256 JWS, pass the original signing-input bytes and decoded signature.
const verifyRs256 = (issuerJwk, signingInput, sig) => core.rs256Verify(issuerJwk, signingInput, sig);
```

Keys are JWKs with exponent 65537 and a 2048-, 3072- or 4096-bit modulus. PSS accepts `PS256` (default), `PS384` or `PS512` with the matching MGF1 hash and digest-length salt. OAEP uses SHA-256 and an optional label.

#### Post-quantum algorithms

```js
const recipient = await core.generateMlKem768KeyPair();
const { ciphertext, sharedSecret } = await core.mlKem768Encapsulate(recipient.publicKey);
const recovered = await core.mlKem768Decapsulate(recipient.privateKey, ciphertext);

const signatures = [
  [core.generateMlDsa65KeyPair, core.mlDsa65Sign, core.mlDsa65Verify],
  [core.generateSlhDsaShake128sKeyPair, core.slhDsaShake128sSign, core.slhDsaShake128sVerify],
];
const [generate, sign, verify] = signatures[0]; // ML-DSA-65
const signer = await generate();
const signature = await sign(signer.privateKey, message, aad);
await verify(signer.publicKey, message, signature, aad);
```

The final signing and verification argument is optional context data. SLH-DSA signing can occupy the calling thread for seconds.

### Recipient encryption (HPKE)

```js
const suite = "X25519-HKDF-SHA256-AES-128-GCM";
const keys = await core.generateHpkeKeyPair(suite);
const packet = await core.hpkeSeal(suite, keys.publicKey, message, undefined, aad);
await core.hpkeOpen(suite, keys.privateKey, packet, undefined, aad);

// Reuse a context for ordered records.
const sender = await core.setupHpkeSender(suite, keys.publicKey);
const receiver = await core.setupHpkeRecipient(suite, keys.privateKey, sender.enc);
try {
  const record = await sender.seal(message, aad);
  await receiver.open(record, aad);
  const exported = await sender.exportSecret(aad, 32);
  const peerExport = await receiver.exportSecret(aad, 32);
} finally {
  sender.close();
  receiver.close();
}
```

One-shot packets contain `enc || ciphertext`. Other Base suites are `P-256-HKDF-SHA256-AES-128-GCM` and `X25519-HKDF-SHA256-ChaCha20Poly1305`. The experimental hybrid suite is `MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05`.

### Authenticated streams

```js
const key = core.randomBytes(32);
const sender = await core.createSecretStreamPush(key);
const receiver = await core.createSecretStreamPull(key, sender.header);
try {
  const packet = sender.push(message, 3, aad);
  const { message: opened, tag } = receiver.pull(packet, aad);
  sender.finish();
  receiver.finish();
} finally {
  sender.close();
  receiver.close();
}
```

Secretstream uses libsodium framing, a 24-byte header and record tags for message (0), push (1), rekey (2) and final (3). Preserve record boundaries. `finish()` checks for an authenticated final record.

### Authenticated encryption (AEAD)

```js
import { generateKey, encrypt, decrypt } from "react-hash/aead";

const key = generateKey("AES-128-GCM");
const packet = await encrypt("AES-128-GCM", key, message, aad);
const plaintext = await decrypt("AES-128-GCM", key, packet, aad);

const sender = generateKey("ChaCha20-Poly1305");
const record = await encrypt("ChaCha20-Poly1305", sender, message);
await decrypt("ChaCha20-Poly1305", sender.exportKey(), record);
```

Packets contain `nonce || ciphertext || tag` with a 16-byte tag. Pass the same profile, key and optional associated data when decrypting. Authentication failure rejects.

Prepare an AES key once for repeated operations. The handle reuses a non-extractable Web Crypto key on supported hosts and owns a private copy on portable hosts.

```js
import { prepareAesGcmKey } from "react-hash/aead";

const aes = await prepareAesGcmKey("AES-128-GCM", key); // key from the example above
try {
  const packet = await aes.encrypt(message, aad);
  const plaintext = await aes.decrypt(packet, aad);              // Uint8Array
  const buffer = await aes.decryptBuffer(packet, aad);          // ArrayBuffer
} finally {
  aes.close();
}
```

`aes.decrypt(packet, aad)` returns a `Uint8Array`. `aes.decryptBuffer(packet, aad)` returns an `ArrayBuffer` and passes through the host’s decryption Promise on Web Crypto. Closing the handle rejects new operations and lets in-flight operations finish.

- `AES-128-GCM` and `AES-256-GCM` use a random 12-byte nonce and a 16- or 32-byte key. Supported hosts use Web Crypto.
- `XChaCha20-Poly1305` uses a 32-byte key and a random 24-byte nonce.
- `ChaCha20-Poly1305` uses a generated sender and a 12-byte counter. Generate a fresh sender after a restart.

Use a separate key per profile. Rotate after 1,000,000 encryptions or 4 GiB of plaintext plus associated data, whichever comes first. The ChaCha20 sender enforces both limits. Applications track raw-key usage across writers.

### Optional WebAssembly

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

### crypto-react and legacy imports

```js
import { hash, hmac, HashAlgorithms, HmacAlgorithms, Encoders } from "react-hash/crypto-react";

await hash("hello", HashAlgorithms.SHA3, Encoders.Base64);
await hmac("hello", "secret", HmacAlgorithms.HmacSHA3, Encoders.hex);
```


Encoders are `hex`, `Base64`, `latin1`, `utf8` and `utf16`. Algorithm functions also accept legacy WordArrays. Existing imports from `react-hash/index`, `react-hash/Constants` and `react-hash/src/Hash/lib` remain available.

```js
import constants from "react-hash/Constants";
import lib from "react-hash/src/Hash/lib";

const words = lib.enc.Utf8.parse("hello");
await core.JSHash(words, constants.HashAlgorithms.sha256);
```

## Compatibility

### Breaking changes from 0.1.1 to 1.0.0

The 1.0.0 release line keeps the five original root exports: `JSHash`, `JSHmac`, `CONSTANTS`, `useHash`, and `useHmac`. Existing `JSHash` and `JSHmac` calls with supported 0.1.1 algorithms still return the same lowercase hex digests.

| Area | 0.1.1 | 1.0.0 |
| --- | --- | --- |
| HMAC secret | `useHmac()` used the built-in key `"SecretKey"`. | The tag stays `undefined` until you pass a secret or call `setSecret`. |
| Digest updates | Both hooks displayed the previous digest during recalculation and could retain it after an error. | The digest is `undefined` until the current inputs produce a result. |
| Hook types | Declarations typed the digest as `string` and setters as returning `Promise<void>`. | Digests are `string \| undefined`. Setters return `void`, as they already did at runtime in 0.1.1. |
| React installation | React 18.2 was a required peer and could be installed automatically. | React is an optional peer. The root and hook entries require React 18.2+ within 18.x or React 19.x. |
| Legacy randomness | `WordArray.random(n)` used `Math.random()`. | Positive lengths require a secure random source. Invalid byte lengths throw `RangeError`. |
| Source builds | Git checkouts could run directly from source. | A checkout needs generated files in `dist/`. The npm tarball includes them. |

### Migration guide

1. **Choose your import.** In a React app, declare a supported React version in your app’s dependencies and keep importing hooks from `react-hash`. In a script or server that only uses functions, change the import to `import { JSHash, JSHmac } from "react-hash/core"`.
2. **Supply an HMAC key.** Pass it as the third argument to `useHmac`, or call the returned `setSecret` when the key becomes available. To reproduce a historical tag, use its original algorithm and key. Anyone can reproduce tags made with the old public default. Recompute those from trusted data with a private key before relying on them for authentication.
3. **Read the result on render.** Remove `.then(...)` or `await` from setter calls. Handle `undefined` before displaying or submitting a digest. The tuple order is still `[digest, setAlgorithm, setMessage]`, with `setSecret` fourth for HMAC.

```jsx
import { useHmac } from "react-hash";

function MessageTag({ initialSecret }) {
  const [tag, , setMessage] = useHmac("HmacSHA256", "", initialSecret);
  return (
    <label>
      Message <input onChange={event => setMessage(event.target.value)} />
      <output>{tag ?? "Waiting for tag…"}</output>
    </label>
  );
}
```

**For older runtimes and toolchains:**

- If you call `WordArray.random(n)`, pass a nonnegative integer byte count and provide host-backed `crypto.getRandomValues` for positive lengths.
- If you consume a raw checkout with install scripts disabled, install development dependencies and run `npm run build`. Normal Git installs run the `prepare` script.
- If you type-check dependency declarations, use TypeScript with the built-in `Awaited` type (4.5+) and include `ES2018.AsyncIterable` or a later aggregate library in `tsconfig.json`. If your JavaScript target cannot parse optional chaining, include `react-hash` in your transpilation step.

## Agent skill

For package-specific guidance, point your agent at `node_modules/react-hash/.agents/skills/react-hash/SKILL.md`. To install the skill in your project, copy the entire `react-hash` skill directory into your project's `.agents/skills/`. [Read the skill](.agents/skills/react-hash/SKILL.md).
