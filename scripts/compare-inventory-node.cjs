// node compare-inventory-node.cjs <external reference directory> <installed consumer directory>
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const reference = createRequire(resolve(process.argv[2], "package.json"));
const installed = createRequire(resolve(process.argv[3], "package.json"));
const js = installed("react-hash/core"),
  wasm = installed("react-hash/core/wasm");
const { CipherSuite, HkdfSha256, DhkemP256HkdfSha256, Aes128Gcm } = reference("@hpke/core");
const { DhkemX25519HkdfSha256 } = reference("@hpke/dhkem-x25519");
const { Chacha20Poly1305 } = reference("@hpke/chacha20poly1305");
const { XWing } = reference("@hpke/hybridkem-x-wing");
const sodium = reference("libsodium-wrappers-sumo");
const bytes = (b) => Buffer.from(b);
const rows = [];
async function compare(name, methods, count = 3) {
  const samples = {};
  for (let r = 0; r < count; r++)
    for (let j = 0; j < methods.length; j++) {
      const [label, run] = methods[(j + r) % methods.length],
        start = performance.now();
      await run();
      (samples[label] ??= []).push(performance.now() - start);
    }
  rows.push({ name, samples });
}
async function main() {
  const cores = [
      ["js", js],
      ["wasm", wasm],
    ],
    msg = Buffer.alloc(256, 7),
    label = Buffer.from("info"),
    aad = Buffer.from("aad");
  for (const [suite, kem, encLen, aead] of [
    ["X25519-HKDF-SHA256-ChaCha20Poly1305", new DhkemX25519HkdfSha256(), 32, new Chacha20Poly1305()],
    ["X25519-HKDF-SHA256-AES-128-GCM", new DhkemX25519HkdfSha256(), 32, new Aes128Gcm()],
    ["P-256-HKDF-SHA256-AES-128-GCM", new DhkemP256HkdfSha256(), 65, new Aes128Gcm()],
    ["MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05", new XWing(), 1120, new Chacha20Poly1305()],
  ]) {
    const hpke = new CipherSuite({ kem, kdf: new HkdfSha256(), aead });
    const pair = await js.generateHpkeKeyPair(suite),
      pk = await kem.deserializePublicKey(pair.publicKey),
      sk = await kem.deserializePrivateKey(pair.privateKey);
    async function seal() {
      const c = await hpke.createSenderContext({ recipientPublicKey: pk, info: label });
      return Buffer.concat([bytes(c.enc), bytes(await c.seal(msg, aad))]);
    }
    async function open(packet) {
      const c = await hpke.createRecipientContext({
        recipientKey: sk,
        enc: packet.subarray(0, encLen),
        info: label,
      });
      return bytes(await c.open(packet.subarray(encLen), aad));
    }
    const sender = await wasm.setupHpkeSender(suite, pair.publicKey, label);
    const receiver = await hpke.createRecipientContext({ recipientKey: sk, enc: sender.enc, info: label });
    assert.deepEqual(bytes(await sender.exportSecret(aad, 65)), bytes(await receiver.export(aad, 65)));
    for (let i = 0; i < 3; i++)
      assert.deepEqual(bytes(await receiver.open(await sender.seal(msg, aad), aad)), msg);
    sender.close();
    const packet = await seal();
    for (const [, a] of cores) {
      assert.deepEqual(bytes(await a.hpkeOpen(suite, pair.privateKey, packet, label, aad)), msg);
      assert.deepEqual(await open(await a.hpkeSeal(suite, pair.publicKey, msg, label, aad)), msg);
    }
    await compare(suite + " seal", [
      ...cores.map(([s, a]) => [s, () => a.hpkeSeal(suite, pair.publicKey, msg, label, aad)]),
      ["hpke-js", seal],
    ]);
    await compare(suite + " open", [
      ...cores.map(([s, a]) => [s, () => a.hpkeOpen(suite, pair.privateKey, packet, label, aad)]),
      ["hpke-js", () => open(packet)],
    ]);
  }
  const { gcm } = reference("@noble/ciphers/aes.js");
  const { chacha20poly1305, xchacha20poly1305 } = reference("@noble/ciphers/chacha.js");
  const portable = installed("react-hash/aead"),
    accelerated = installed("react-hash/aead/wasm");
  for (const [profile, ref] of [
    ["AES-128-GCM", gcm],
    ["AES-256-GCM", gcm],
    ["ChaCha20-Poly1305", chacha20poly1305],
    ["XChaCha20-Poly1305", xchacha20poly1305],
  ]) {
    const sender = portable.generateKey(profile),
      key = sender.exportKey ? sender.exportKey() : sender;
    const size = profile.startsWith("XChaCha") ? 24 : 12;
    for (const n of [32, 65536]) {
      const data = crypto.randomBytes(n),
        packet = await accelerated.encrypt(profile, sender, data, aad);
      assert.deepEqual(bytes(ref(key, packet.subarray(0, size), aad).decrypt(packet.subarray(size))), data);
      await compare(profile + " encrypt " + n, [
        ["public", () => portable.encrypt(profile, sender, data, aad)],
        ["wasm", () => accelerated.encrypt(profile, sender, data, aad)],
        ["noble", () => ref(key, crypto.randomBytes(size), aad).encrypt(data)],
      ]);
      await compare(profile + " decrypt " + n, [
        ["public", () => portable.decrypt(profile, key, packet, aad)],
        ["wasm", () => accelerated.decrypt(profile, key, packet, aad)],
        ["noble", () => ref(key, packet.subarray(0, size), aad).decrypt(packet.subarray(size))],
      ]);
    }
  }
  const additions = reference("@noble/hashes/sha3-addons.js");
  const { aeskw, aeskwp } = reference("@noble/ciphers/aes.js");
  const kek = crypto.randomBytes(32);
  async function compareBytes(name, ours, peer, peerName) {
    const expected = bytes(await peer());
    for (const [, api] of cores) assert.deepEqual(bytes(await ours(api)), expected);
    await compare(name, [...cores.map(([label, api]) => [label, () => ours(api)]), [peerName, peer]]);
  }
  for (const [profile, factory] of [
    ["AES-KW", aeskw],
    ["AES-KWP", aeskwp],
  ]) {
    const material = msg.subarray(0, profile === "AES-KW" ? 32 : 29);
    await compareBytes(
      profile + " wrap",
      (api) => api.aesWrapKey(profile, kek, material),
      () => factory(kek).encrypt(material),
      "noble",
    );
  }
  for (const bits of [384, 512]) {
    const hash = "sha" + bits,
      prf = "HMAC-SHA" + bits;
    await compareBytes(
      "HKDF-" + bits,
      (api) => api["hkdfSha" + bits](msg, kek, label, 64),
      () => crypto.hkdfSync(hash, msg, kek, label, 64),
      "openssl",
    );
    await compareBytes(
      "PBKDF2-" + bits + " 1000 iterations",
      (api) => api.pbkdf2(msg, kek, { prf, iterations: 1000, length: 48 }),
      () => crypto.pbkdf2Sync(msg, kek, 1000, 48, hash),
      "openssl",
    );
  }
  for (const bits of [128, 256]) {
    const options = { dkLen: 64, personalization: label };
    await compareBytes(
      "cSHAKE" + bits,
      (api) => api["cshake" + bits](msg, 64, undefined, label),
      () => additions["cshake" + bits](msg, options),
      "noble",
    );
    await compareBytes(
      "KMAC" + bits,
      (api) => api["kmac" + bits](kek, msg, 64, label),
      () => additions["kmac" + bits](kek, msg, options),
      "noble",
    );
    await compareBytes(
      "HMAC-SHA3-" + 2 * bits,
      (api) => api.hmacBytes(msg, kek, "HMAC-SHA3-" + 2 * bits),
      () =>
        crypto
          .createHmac("sha3-" + 2 * bits, kek)
          .update(msg)
          .digest(),
      "openssl",
    );
  }
  for (const bits of [384, 521]) {
    const peer = crypto.createECDH("secp" + bits + "r1");
    const point = peer.generateKeys(),
      pair = await js["generateP" + bits + "KeyPair"]();
    await compareBytes(
      "P-" + bits + " ECDH",
      (api) => api["p" + bits + "Agree"](pair.privateKey, point),
      () => peer.computeSecret(pair.publicKey),
      "openssl",
    );
  }
  await sodium.ready;
  const streamKey = crypto.randomBytes(32);
  for (const [, a] of cores) {
    const push = await a.createSecretStreamPush(streamKey),
      peer = sodium.crypto_secretstream_xchacha20poly1305_init_pull(push.header, streamKey);
    for (const tag of [0, 2, 1, 3]) {
      const opened = sodium.crypto_secretstream_xchacha20poly1305_pull(peer, push.push(msg, tag, aad), aad);
      assert.equal(opened.tag, tag);
      assert.deepEqual(bytes(opened.message), msg);
    }
    push.finish();
  }
  await compare("secretstream 64 records of 256 bytes", [
    ...cores.map(([s, a]) => [
      s,
      async () => {
        const h = await a.createSecretStreamPush(streamKey);
        for (let i = 0; i < 64; i++) h.push(msg, i === 63 ? 3 : 0, aad);
        h.finish();
      },
    ]),
    [
      "libsodium",
      () => {
        const h = sodium.crypto_secretstream_xchacha20poly1305_init_push(streamKey);
        for (let i = 0; i < 64; i++)
          sodium.crypto_secretstream_xchacha20poly1305_push(h.state, msg, aad, i === 63 ? 3 : 0);
      },
    ],
  ]);
  for (const type of ["ml-kem-768", "ml-dsa-65", "slh-dsa-shake-128s"]) {
    const isKem = type === "ml-kem-768",
      prefix = isKem ? "mlKem768" : type === "ml-dsa-65" ? "mlDsa65" : "slhDsaShake128s";
    const gen = "generate" + prefix[0].toUpperCase() + prefix.slice(1) + "KeyPair";
    const peer = crypto.generateKeyPairSync(type),
      keys = await wasm[gen](),
      count = type.startsWith("slh") ? 1 : 3;
    await compare(
      type + " keygen",
      [...cores.map(([s, a]) => [s, () => a[gen]()]), ["openssl", () => crypto.generateKeyPairSync(type)]],
      count,
    );
    if (isKem) {
      const ct = await js.mlKem768Encapsulate(keys.publicKey),
        ref = crypto.encapsulate(peer.publicKey);
      await compare(type + " encapsulate", [
        ...cores.map(([s, a]) => [s, () => a.mlKem768Encapsulate(keys.publicKey)]),
        ["openssl", () => crypto.encapsulate(peer.publicKey)],
      ]);
      await compare(type + " decapsulate", [
        ...cores.map(([s, a]) => [s, () => a.mlKem768Decapsulate(keys.privateKey, ct.ciphertext)]),
        ["openssl", () => crypto.decapsulate(peer.privateKey, ref.ciphertext)],
      ]);
    } else {
      const sig = await wasm[prefix + "Sign"](keys.privateKey, msg),
        ref = crypto.sign(null, msg, peer.privateKey);
      await compare(
        type + " sign",
        [
          ...cores.map(([s, a]) => [s, () => a[prefix + "Sign"](keys.privateKey, msg)]),
          ["openssl", () => crypto.sign(null, msg, peer.privateKey)],
        ],
        count,
      );
      await compare(type + " verify", [
        ...cores.map(([s, a]) => [s, () => a[prefix + "Verify"](keys.publicKey, msg, sig)]),
        ["openssl", () => crypto.verify(null, msg, peer.publicKey, ref)],
      ]);
    }
  }
  const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }),
    priv = rsa.privateKey.export({ format: "jwk" }),
    pub = rsa.publicKey.export({ format: "jwk" });
  const opts = { key: rsa.privateKey, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
    small = msg.subarray(0, 32);
  const sig = crypto.sign("sha256", msg, opts),
    oa = { key: rsa.privateKey, oaepHash: "sha256", oaepLabel: label },
    ct = crypto.publicEncrypt(oa, small);
  for (const [name, ours, native] of [
    ["PSS sign", (a) => a.rsaPssSign(priv, msg), () => crypto.sign("sha256", msg, opts)],
    ["PSS verify", (a) => a.rsaPssVerify(pub, msg, sig), () => crypto.verify("sha256", msg, opts, sig)],
    ["OAEP encrypt", (a) => a.rsaOaepEncrypt(pub, small, label), () => crypto.publicEncrypt(oa, small)],
    ["OAEP decrypt", (a) => a.rsaOaepDecrypt(priv, ct, label), () => crypto.privateDecrypt(oa, ct)],
  ])
    await compare("RSA-2048 " + name, [...cores.map(([s, a]) => [s, () => ours(a)]), ["openssl", native]]);
  const pkcsSig = crypto.sign("sha256", msg, rsa.privateKey);
  await compare("RS256 verify", [
    ...cores.map(([label, a]) => [label, () => a.rs256Verify(pub, msg, pkcsSig)]),
    ["openssl", () => crypto.verify("sha256", msg, rsa.publicKey, pkcsSig)],
  ]);
  for (const bits of [384, 512]) {
    const hash = "sha" + bits,
      ps = "PS" + bits,
      ref = { ...opts, saltLength: bits / 8 };
    const signed = crypto.sign(hash, msg, ref);
    await compare(ps + " verify", [
      ...cores.map(([label, a]) => [label, () => a.rsaPssVerify(pub, msg, signed, ps)]),
      ["openssl", () => crypto.verify(hash, msg, { ...ref, key: rsa.publicKey }, signed)],
    ]);
  }
  await compare(
    "RSA-2048 keygen",
    [
      ...cores.map(([s, a]) => [s, () => a.generateRsaKeyPair("PS256", 2048)]),
      ["openssl", () => crypto.generateKeyPairSync("rsa", { modulusLength: 2048 })],
    ],
    1,
  );
  return {
    rows,
    node: process.version,
    openssl: process.versions.openssl,
    unit: "milliseconds per operation",
  };
}
main().then(
  (r) => console.log(JSON.stringify(r, null, 2)),
  (e) => {
    console.error(e);
    process.exitCode = 1;
  },
);
