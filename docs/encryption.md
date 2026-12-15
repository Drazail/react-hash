# Encryption

[react-hash](../README.md) · [Core API](core.md) · [Recipient encryption](public-keys.md#recipient-encryption-hpke)

Use these bytes in the examples below.

```js
import * as core from "react-hash/core";

const message = core.decodeBytes("hello", "utf8");
const aad = core.decodeBytes("record-v1", "utf8");
```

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

const aes = await prepareAesGcmKey("AES-128-GCM", key); // key from the example above
try {
  const packet = await aes.encrypt(message, aad);
  const plaintext = await aes.decrypt(packet, aad);              // Uint8Array
  const buffer = await aes.decryptBuffer(packet, aad);          // ArrayBuffer
} finally {
  aes.close();
}
```

Closing the handle rejects new operations and lets in-flight operations finish.

- `AES-128-GCM` and `AES-256-GCM` use a random 12-byte nonce and a 16- or 32-byte key. Supported hosts use Web Crypto.
- `XChaCha20-Poly1305` uses a 32-byte key and a random 24-byte nonce.
- `ChaCha20-Poly1305` uses a generated sender and a 12-byte counter. Generate a fresh sender after a restart.

Use a separate key per profile. Rotate after 1,000,000 encryptions or 4 GiB of plaintext plus associated data, whichever comes first. The ChaCha20 sender enforces both limits. Applications track raw-key usage across writers.

## AES key wrapping

```js
const kek = core.randomBytes(32);
const wrapped = await core.aesWrapKey("AES-KW", kek, core.randomBytes(32));
const recoveredKey = await core.aesUnwrapKey("AES-KW", kek, wrapped);
```

Wrapping keys can be 16, 24 or 32 bytes. `AES-KW` accepts key material of at least 16 bytes in multiples of eight. Use `AES-KWP` for other nonempty lengths. Unwrapping rejects on integrity failure.

## Authenticated streams

```js
const streamKey = core.randomBytes(32);
const pushStream = await core.createSecretStreamPush(streamKey);
const receiver = await core.createSecretStreamPull(streamKey, pushStream.header);
try {
  const packet = pushStream.push(message, 3, aad);
  const { message: opened, tag } = receiver.pull(packet, aad);
  pushStream.finish();
  receiver.finish();
} finally {
  pushStream.close();
  receiver.close();
}
```

Secretstream uses libsodium framing, a 24-byte header and record tags for message (0), push (1), rekey (2) and final (3). Preserve record boundaries. `finish()` checks for an authenticated final record.

See [optional WebAssembly](core.md#optional-webassembly) for the Wasm entries.
