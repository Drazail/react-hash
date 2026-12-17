# Common tasks with react-hash

Install `react-hash` with `npm install react-hash`. For components, use [React hooks](hooks.md). For scripts and workers, import individual algorithms or `react-hash/core`.

## Replace CryptoJS SHA-256 without Node polyfills

For code that used `CryptoJS.SHA256(text).toString()`, keep the UTF-8 input and lowercase hex output. This function runs without React.

```js
import { JSHash } from "react-hash/core";

export async function sha256Hex(text) {
  return JSHash(text, "SHA-256");
}
```

Await the result. For `abc`, expect `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`. For a CryptoJS WordArray, legacy SHA3 or a migration from `crypto-react`, check the [legacy API](compatibility.md#crypto-react-and-legacy-imports) and confirm the digest against existing data.

## Generate and verify an HMAC in JavaScript

Pass the same key bytes and message bytes to the signer and verifier. Transmit the full tag. The example uses hex at the transport boundary.

```js
import { decodeBytes, encodeBytes, hmacBytes, verifyHmac } from "react-hash/core";

export async function signText(text, key) {
  const bytes = decodeBytes(text, "utf8");
  return encodeBytes(await hmacBytes(bytes, key, "HmacSHA256"), "hex");
}

export function verifyText(text, key, hexTag) {
  return verifyHmac(decodeBytes(text, "utf8"), key, "HmacSHA256", decodeBytes(hexTag, "hex"));
}
```

## Encrypt and decrypt bytes with AES-GCM

Use a host with secure randomness. The packet includes the nonce and authentication tag. Keep the key separate from the packet and pass identical associated data to both operations.

```js
import { generateKey, encrypt, decrypt } from "react-hash/aead";

export async function roundTrip(bytes, associatedData) {
  const key = generateKey("AES-256-GCM");
  const packet = await encrypt("AES-256-GCM", key, bytes, associatedData);
  return decrypt("AES-256-GCM", key, packet, associatedData);
}
```

See [encryption](encryption.md) for key reuse and packet formats, and [algorithm imports](algorithms.md) to keep a bundle focused on the operations it needs.
