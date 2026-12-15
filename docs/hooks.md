# React hooks

[react-hash](../README.md) · [Algorithm imports](algorithms.md) · [Core API](core.md)

## Hash text as it changes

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

`useHash()` defaults to MD5 and `"hello World"`. Pass `"SHA-256"` for new uses. `useHmac` requires a secret, supplied initially or through `setSecret`. Earlier versions used the public default `"SecretKey"` when omitted. Verify old tags with their original key and use a private key for new tags.

## Hash bytes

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

## Action hooks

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

Here `aesKey` is a 16-byte key and `message` is a byte view. With `useEncrypt` from `react-hash`, pass the profile first, as in `await encrypt("AES-128-GCM", aesKey, message)`.

## Action hook reference

Import these hooks from `react-hash`. In a component, take the first tuple item with `const [run] = useVerifyHmac()`, for example. Pass keys and messages when you call `run`. The [encryption](encryption.md) and [public key](public-keys.md) guides show how to close prepared keys, streams, and HPKE contexts.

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

## Hook imports and optional Wasm

- Use `react-hash/hooks/<algorithm>` for a fixed algorithm and `react-hash/hooks/<hookName>` for an individual named hook, such as `react-hash/hooks/useVerifyHmac`. See [per-algorithm imports](algorithms.md) for paths and signatures.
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
