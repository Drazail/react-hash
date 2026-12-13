# react-hash

```sh
npm install react-hash
```

| Import | API |
| --- | --- |
| `react-hash` | Core functions, constants and React hooks. React 18.2+ (18.x) or 19.x. |
| `react-hash/core` | Hashing, key derivation, key wrapping, signatures, key agreement, HPKE and authenticated streams. |
| `react-hash/core/wasm` | Same core API with optional WebAssembly and a package-owned JS fallback. |
| `react-hash/hooks/wasm` | Same React hooks, using the opt-in core and AEAD backends. |
| `react-hash/aead` | Authenticated encryption, decryption and key generation. |
| `react-hash/aead/wasm` | Same packet formats with optional WebAssembly. |
| `react-hash/crypto-react` | Compatibility with crypto-react algorithm functions and encoders. |

React is the only optional peer. The core, AEAD and crypto-react entries work without React. The following core examples share these definitions.

```js
import * as core from "react-hash/core";

const message = core.decodeBytes("hello", "utf8");
const aad = core.decodeBytes("record-v1", "utf8");
```

## Hashing and HMAC

### Per-algorithm imports

Install `react-hash` once. Import `react-hash/<algorithm>` for a React-free module or `react-hash/hooks/<algorithm>` for its hooks. Each fixed profile selects its own implementation. The existing selector APIs and optional Wasm entries remain available.

```js
import { sha256 } from "react-hash/sha256";
import { hmacSha256 } from "react-hash/hmac-sha256";
import { randomBytes } from "react-hash/random";
import { generateKey, encrypt } from "react-hash/aes128-gcm";
import { useSha256 } from "react-hash/hooks/sha256";
import { useEd25519Sign } from "react-hash/hooks/ed25519";
import { useVerifyHmac } from "react-hash/hooks/useVerifyHmac";

const bytes = Uint8Array.of(97, 98, 99);
const digest = await sha256(bytes);
const key = generateKey();
const packet = await encrypt(key, bytes);
const macKey = randomBytes(32);
const tag = await hmacSha256(bytes, macKey);

function useMessageCrypto(initialBytes) {
  const [hash, setMessage] = useSha256(initialBytes);
  const [sign, pending, error] = useEd25519Sign();
  return { hash, setMessage, sign, pending, error };
}
```

- **Hashes** · `md5`, `sha1`, `sha224`, `sha256`, `sha384`, `sha512`, `sha512-224`, `sha512-256`, `keccak512`, `sha3-224`, `sha3-256`, `sha3-384`, `sha3-512`, `ripemd160`, `blake2s`, `blake2b`, `blake3`, `shake128`, `shake256`. The function name replaces a hyphen with an underscore, e.g. `sha3_256`. Pass the output length in bytes as the second argument for SHAKE or an optional second argument for BLAKE. Digest functions return `Promise<Uint8Array>`. Digest hooks return `[digest, setMessage]` and accept the same output length.
- **MACs** · `hmac-md5`, `hmac-sha1`, `hmac-sha224`, `hmac-sha256`, `hmac-sha384`, `hmac-sha512`, `hmac-keccak512`, `hmac-ripemd160`, `hmac-sha3-256`, `hmac-sha3-512`, `cshake128`, `cshake256`, `kmac128`, `kmac256`. HMAC functions take `(message, key)`, e.g. `hmacSha3_256(message, key)`.
- **Key derivation** · `hkdf-sha256`, `hkdf-sha384`, `hkdf-sha512`, `pbkdf2`, `pbkdf2-sha256`, `pbkdf2-sha384`, `pbkdf2-sha512`, `argon2id`. A fixed PBKDF2 import takes `(password, salt, { iterations, length })`.
- **Encryption** · `aes128-gcm`, `aes256-gcm`, `chacha20-poly1305`, `xchacha20-poly1305`, `aes-kw`, `aes-kwp`, `aes-wrap`, `secretstream`. Fixed encryption and wrapping imports omit the profile argument.
- **Public keys** · `x25519`, `ed25519`, `p256`, `p384`, `p521`, `rs256`, `rsa-pss`, `ps256`, `ps384`, `ps512`, `rsa-oaep-256`, `ml-kem768`, `ml-dsa65`, `slh-dsa-shake128s`. Use the named operations shown below for each family. The `ps256`, `ps384` and `ps512` imports bind the PSS profile for key generation, signing and verification.
- **HPKE** · `hpke` accepts a suite. Use `hpke-<lowercase suite>` to bind any supported suite, e.g. `react-hash/hpke-p-256-hkdf-sha256-aes-128-gcm`. The fixed operations omit the suite argument.
- **Utilities** · `codecs`, `random`, `key-formats`.

Every existing named hook also has an individual import at `react-hash/hooks/<hookName>`, including `useHash`, `useEncryptWasm` and `useCryptoAction`. Algorithm action hooks return `[run, pending, error]`. Generic selector hooks retain the implementations for the algorithms they accept.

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

## AES key wrapping

```js
const kek = core.randomBytes(32);
const wrapped = await core.aesWrapKey("AES-KW", kek, core.randomBytes(32));
const recoveredKey = await core.aesUnwrapKey("AES-KW", kek, wrapped);
```

Wrapping keys can be 16, 24 or 32 bytes. `AES-KW` accepts key material of at least 16 bytes in multiples of eight. Use `AES-KWP` for other nonempty lengths. Unwrapping rejects on integrity failure.

## Signatures and key agreement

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

### Key and signature formats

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

### RSA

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

### Post-quantum algorithms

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

## Recipient encryption (HPKE)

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
  const exported = await receiver.exportSecret(aad, 32);
} finally {
  sender.close();
  receiver.close();
}
```

One-shot packets contain `enc || ciphertext`. Other Base suites are `P-256-HKDF-SHA256-AES-128-GCM` and `X25519-HKDF-SHA256-ChaCha20Poly1305`. The experimental hybrid suite is `MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05`.

## Authenticated streams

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

## Authenticated encryption (AEAD)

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

const aes = await prepareAesGcmKey("AES-128-GCM", key);
try {
  const packet = await aes.encrypt(message, aad);
  const plaintext = new Uint8Array(await aes.decryptBuffer(packet, aad));
} finally {
  aes.close();
}
```

`aes.decrypt(packet, aad)` returns a `Uint8Array`. `aes.decryptBuffer(packet, aad)` returns an `ArrayBuffer` and passes through the host’s decryption Promise on Web Crypto. Closing the handle rejects new operations and lets in-flight operations finish.

- `AES-128-GCM` and `AES-256-GCM` use a random 12-byte nonce and a 16- or 32-byte key. Supported hosts use Web Crypto.
- `XChaCha20-Poly1305` uses a 32-byte key and a random 24-byte nonce.
- `ChaCha20-Poly1305` uses a generated sender and a 12-byte counter. Generate a fresh sender after a restart.

Use a separate key per profile. Rotate after 1,000,000 encryptions or 4 GiB of plaintext plus associated data, whichever comes first. The ChaCha20 sender enforces both limits. Applications track raw-key usage across writers.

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

Both optional entries fall back to package-owned JS.

## crypto-react and legacy imports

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

## React hooks

```jsx
import { useHash, useHmac, useEncrypt, useDecrypt } from "react-hash";

function useMessageCrypto(text, secret) {
  const [digest, setAlgorithm, setMessage] = useHash("SHA-256", text);
  const [tag, setMac, setMacMessage, setSecret] = useHmac("HmacSHA256", text, secret);
  const [seal, encryptPending, encryptError] = useEncrypt();
  const [open, decryptPending, decryptError] = useDecrypt();
  return { digest, tag, setAlgorithm, setMessage, setMac, setMacMessage, setSecret,
    seal, open, encryptPending, decryptPending, encryptError, decryptError };
}
```

Digest values start as `undefined`. Setters return `void` and update the algorithm, message, then secret in tuple order. `useHash()` defaults to MD5 and `"hello World"`. `useHmac` produces a tag only after you pass a secret or call `setSecret`. Earlier versions used the public default `"SecretKey"` when the key was omitted. Verify existing tags with their original key during migration and use a private key for new tags. Pending or failed computations expose `undefined`.

Call `seal(profile, key, plaintext, aad?)` or `open(profile, key, packet, aad?)` from an event handler. Their promises return the result. Pending and error reflect the latest invocation.

### Byte digests

```jsx
import { useDigestBytes, useXofBytes } from "react-hash";

function useMessageDigests(initialBytes) {
  const [digest, setAlgorithm, setBytes, setOutputLength] = useDigestBytes("BLAKE3", initialBytes, 32);
  const [output, setXof, setInput, setLength] = useXofBytes("SHAKE256", initialBytes, 64);
  return { digest, setAlgorithm, setBytes, setOutputLength, output, setXof, setInput, setLength };
}
```

Pass initial values once, then use the setters to change them. Supply a new byte view when its contents change. An omitted message leaves the result `undefined`. An empty view hashes the empty message. `useDigestBytes` defaults to SHA-256. The optional output length applies to BLAKE2 and BLAKE3. `useXofBytes` defaults to SHAKE256 with 32 output bytes.

### Action hooks

For every other core or AEAD function, prefix its name with `use` and capitalize the first letter. For example, `ed25519Sign` becomes `useEd25519Sign`, `randomBytes` becomes `useRandomBytes`, and `prepareAesGcmKey` becomes `usePrepareAesGcmKey`. Use `useHmacBatch` for `JSHmacBatch`. The compatibility adapter's `hash` and `hmac` are available as `useCryptoReactHash` and `useCryptoReactHmac`.

```jsx
import { useEd25519Sign } from "react-hash";

function SignButton({ seed, message, onSignature, onError }) {
  const [sign, pending] = useEd25519Sign();
  return <button disabled={pending} onClick={() => sign(seed, message).then(onSignature, onError)}>Sign</button>;
}
```

Each action returns `[run, pending, error]`. Call `run` with the function's original arguments. It returns a Promise, including for synchronous utilities. Each call receives its own result or rejection. The latest invocation controls the displayed pending and error state. The caller owns returned keys, streams and HPKE contexts and calls their documented cleanup methods.

```jsx
import { useDigestBytes, useDecrypt } from "react-hash/hooks/wasm";
import { useCryptoAction } from "react-hash";
import { Encoders } from "react-hash/crypto-react";

function usePacketCrypto(initialBytes) {
  const [digest, setAlgorithm, setBytes] = useDigestBytes("SHA-512", initialBytes);
  const [decrypt, pending, error] = useDecrypt();
  const [parseHex] = useCryptoAction(Encoders.hex.parse);
  return { digest, setAlgorithm, setBytes, decrypt, pending, error, parseHex };
}
```

`useCryptoAction(fn)` also wraps an existing callable, including a bound handle method. Pass a stable function to keep the returned action stable across renders.

## Agent skill

For package-specific guidance, point your agent at `node_modules/react-hash/.agents/skills/react-hash/SKILL.md`. To install the skill in your project, copy the entire `react-hash` skill directory into your project's `.agents/skills/`. [Read the skill](.agents/skills/react-hash/SKILL.md).
