# Public keys

[react-hash](../README.md) · [Core API](core.md) · [Encryption](encryption.md)

Run each example separately with this setup.

```js
import * as core from "react-hash/core";

const message = core.decodeBytes("hello", "utf8");
const aad = core.decodeBytes("record-v1", "utf8");
```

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

Ed25519 uses a 32-byte private seed. NIST curves use uncompressed SEC1 public keys and fixed-width `r || s` signatures. Choose one curve for both peers.

```js
const curves = [
  [core.generateP256KeyPair, core.p256PublicKey, core.p256Agree, core.p256Sign, core.p256Verify],
  [core.generateP384KeyPair, core.p384PublicKey, core.p384Agree, core.p384Sign, core.p384Verify],
  [core.generateP521KeyPair, core.p521PublicKey, core.p521Agree, core.p521Sign, core.p521Verify],
];
const [generate, publicFromPrivate, agree, sign, verify] = curves[1]; // ES384
const alice = await generate();
const bob = await generate();
const shared = await agree(alice.privateKey, bob.publicKey);
const signer = await generate();
const signature = await sign(signer.privateKey, message);
await verify(await publicFromPrivate(signer.privateKey), message, signature);
```

## Key and signature formats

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

## RSA

This example generates separate signing and encryption keys. Generating 3072-bit keys in JavaScript can take minutes. Reuse the appropriate key pair for subsequent operations.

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

## Post-quantum algorithms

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

The last argument to sign and verify is optional context data. Select `signatures[1]` for SLH-DSA-SHAKE-128s. SLH-DSA signing can occupy the calling thread for seconds.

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
  const exported = await sender.exportSecret(aad, 32);
  const peerExport = await receiver.exportSecret(aad, 32);
} finally {
  sender.close();
  receiver.close();
}
```

One-shot packets contain `enc || ciphertext`. Other Base suites are `P-256-HKDF-SHA256-AES-128-GCM` and `X25519-HKDF-SHA256-ChaCha20Poly1305`. The experimental hybrid suite is `MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05`.
