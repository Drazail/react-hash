const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createHash, createHmac, hkdfSync, pbkdf2Sync } = require("node:crypto");
const { signaturesAvailable, kemAvailable, argonAvailable } = require("./crypto-peers.cjs");
const hex = (bytes) => Buffer.from(bytes).toString("hex");

test("forced JS and C reproduce NIST ACVP keygen, encapsulation and signature vectors", async () => {
  const vectors = require("../__tests__/fixtures/nist-acvp-inventory.json");
  const { readFileSync } = require("node:fs"),
    { buildSync } = require("esbuild");
  const src = buildSync({
    entryPoints: ["src/wasm/pq.generated.js"],
    bundle: true,
    write: false,
    format: "cjs",
  }).outputFiles[0].text;
  const mod = { exports: {} };
  new Function("module", "exports", src)(mod, mod.exports);
  const compiled = new WebAssembly.Module(readFileSync("src/wasm/pq.wasm"));
  const sizes = { kem: [1184, 2400, 1088], dsa: [1952, 4032, 3309], slh: [32, 64, 7856] };
  const from = (s) => Buffer.from(s, "hex");
  const fingerprint = (data) => createHash("sha256").update(data).digest("hex");
  for (const create of [mod.exports.createPqModule, () => new WebAssembly.Instance(compiled).exports]) {
    const module = create();
    assert.equal(module.pq_reserve(20000), 1);
    const io = new Uint8Array(module.memory.buffer, module.pq_io(), 20000);
    for (const v of vectors.keyGen) {
      const [pub, priv] = sizes[v.profile],
        seed = from(v.seed);
      io.set(seed);
      module[v.profile + "_keygen"]();
      assert.equal(fingerprint(io.subarray(seed.length, seed.length + pub)), v.pk);
      assert.equal(fingerprint(io.subarray(seed.length + pub, seed.length + pub + priv)), v.sk);
    }
    for (const v of vectors.operations) {
      let offset = 0;
      for (const value of [v.sk || v.pk, v.rnd, v.ctx || "", v.msg || ""]) {
        const input = from(value);
        io.set(input, offset);
        offset += input.length;
      }
      if (v.profile === "kem") assert.equal(module.kem_encap(), 1);
      else module[v.profile + "_sign"](v.ctx.length / 2, v.msg.length / 2);
      const length = sizes[v.profile][2];
      assert.equal(fingerprint(io.subarray(offset, offset + length)), v.expected, "ACVP case " + v.tcId);
      if (v.secret)
        assert.equal(hex(io.subarray(offset + length, offset + length + 32)), v.secret.toLowerCase());
    }
  }
});
test("curve SPKI, PKCS#8 and DER signatures exchange with OpenSSL", async () => {
  const api = require("react-hash/core"),
    c = require("node:crypto");
  for (const [curve, type, gen] of [
    ["P-256", "ec", "generateP256KeyPair"],
    ["Ed25519", "ed25519", "generateEd25519KeyPair"],
    ["X25519", "x25519", "generateX25519KeyPair"],
  ]) {
    const k = await api[gen](),
      der = api.exportPkcs8(curve, k.privateKey);
    const sk = c.createPrivateKey({ key: Buffer.from(der), format: "der", type: "pkcs8" });
    const spki = c.createPublicKey(sk).export({ type: "spki", format: "der" });
    assert.equal(hex(api.importSpki(curve, spki)), hex(k.publicKey));
    assert.equal(hex(api.exportSpki(curve, k.publicKey)), hex(spki));
    const peer = c.generateKeyPairSync(type, curve === "P-256" ? { namedCurve: "prime256v1" } : undefined);
    const raw = api.importPkcs8(curve, peer.privateKey.export({ type: "pkcs8", format: "der" }));
    const expected =
      curve === "P-256"
        ? await api.p256PublicKey(raw)
        : curve === "Ed25519"
          ? await api.ed25519PublicKey(raw)
          : await api.x25519PublicKey(raw);
    assert.equal(
      hex(expected),
      hex(api.importSpki(curve, peer.publicKey.export({ type: "spki", format: "der" }))),
    );
    assert.throws(() => api.importSpki(curve, Buffer.concat([spki, Buffer.alloc(1)])));
    assert.throws(() => api.importPkcs8(curve, der.subarray(1)));
    if (curve === "P-256") {
      const msg = Buffer.from("DER signature"),
        sig = c.sign("sha256", msg, sk);
      const rs = api.p256SignatureFromDer(sig);
      assert.equal(await api.p256Verify(k.publicKey, msg, rs), true);
      assert.equal(hex(api.p256SignatureToDer(rs)), hex(sig));
      assert.throws(() => api.p256SignatureFromDer(Buffer.from("300702020001020101", "hex")));
    }
  }
});
test("crypto-react algorithm functions and encoders match captured outputs", async () => {
  const compat = require("react-hash/crypto-react"),
    f = require("../__tests__/fixtures/crypto-react.json");
  async function compare(p, result) {
    if (result.error) {
      await assert.rejects(p, { name: result.error });
      return;
    }
    assert.equal(await p, result.value);
  }
  for (const row of f.records) {
    for (const [k, r] of Object.entries(row.hashes))
      await compare(compat.hash(row.message, compat.HashAlgorithms[k]), r);
    for (const [k, r] of Object.entries(row.macs))
      await compare(compat.hmac(row.message, row.key, compat.HmacAlgorithms[k]), r);
  }
  for (const [k, r] of Object.entries(f.encoders)) {
    await compare(compat.hash("abc", compat.HashAlgorithms.SHA256, compat.Encoders[k]), r.hash);
    await compare(compat.hmac("abc", "key", compat.HmacAlgorithms.HmacSHA256, compat.Encoders[k]), r.hmac);
  }
});
test("AEAD JS/C and native packets interoperate across entries", async () => {
  const portable = require("react-hash/aead"),
    wasm = require("react-hash/aead/wasm");
  for (const profile of ["AES-256-GCM", "XChaCha20-Poly1305", "ChaCha20-Poly1305"]) {
    const sender = portable.generateKey(profile),
      key = sender.exportKey ? sender.exportKey() : sender;
    for (const n of [0, 1, 15, 16, 17, 63, 64, 65, 257]) {
      const data = Buffer.alloc(n, 201),
        aad = Buffer.alloc(n % 18, 56);
      for (const [a, b] of [
        [portable, wasm],
        [wasm, portable],
      ]) {
        const ct = await a.encrypt(profile, sender, data, aad);
        assert.equal(hex(await b.decrypt(profile, key, ct, aad)), hex(data));
        ct[ct.length - 1] ^= 16;
        await assert.rejects(b.decrypt(profile, key, ct, aad));
      }
    }
  }
});
for (const entry of ["react-hash/core", "react-hash/core/wasm"]) {
  const api = require(entry);
  test(entry + " parameterized BLAKE outputs, tree boundaries and stream cancellation", async () => {
    const bytes = Uint8Array.from({ length: 65537 }, (_, i) => i % 251);
    const cases = [
      [1023, 65, "e9213f37ffaa0c0f12bf9c5e0fb8a6a1c1c22b1ecaa427d6330ac4030c3a4f79"],
      [1024, 128, "f7faf6022f95135de3192c78d4e93246eaf82f681e5d138f27c6ce3bd25d0782"],
      [1025, 257, "e59ae77f51572d96237114cda08289f17e85e9890138da7761dcb41bc5078900"],
      [65537, 300, "3355eb200a9d68fd6915cd911f71a1d75443ea97d02d02313f1a0823bbea29cc"],
    ];
    for (const [length, out, expected] of cases) {
      const input = bytes.subarray(0, length);
      const parts = [input.subarray(0, 64), input.subarray(64, 1024), input.subarray(1024)];
      for (const result of [
        await api.xofBytes(input, "BLAKE3", out),
        await api.digestStream(parts, "BLAKE3", { outputLength: out }),
      ]) {
        assert.equal(createHash("sha256").update(result).digest("hex"), expected);
      }
    }
    assert.equal(
      hex(await api.digestBytes(bytes.subarray(0, 177), "BLAKE2b", { outputLength: 19 })),
      "54d31a9e15691b6c362d96c403bff9885bbb2d",
    );
    assert.equal(
      hex(await api.digestBytes(bytes.subarray(0, 177), "BLAKE2s", { outputLength: 17 })),
      "e6ff10359b53217c3c8f81f6ffe9d067f1",
    );
    const controller = new AbortController();
    let closed = false,
      ready;
    const started = new Promise((resolve) => (ready = resolve));
    const iter = {
      [Symbol.asyncIterator]() {
        return this;
      },
      next() {
        ready();
        return new Promise(() => {});
      },
      return() {
        closed = true;
        return { done: true };
      },
    };
    const pending = api.digestStream(iter, "BLAKE3", { signal: controller.signal });
    await started;
    controller.abort(Error("stop"));
    await assert.rejects(pending, /stop/);
    assert.equal(closed, true);
  });
  test(entry + " fixed digests, XOFs, streams and HMAC", async () => {
    const data = Buffer.alloc(131073);
    for (let i = 0; i < data.length; i++) data[i] = i % 251;
    for (const [profile, native] of Object.entries({
      "SHA-512/224": "sha512-224",
      "SHA-512/256": "sha512-256",
      "RIPEMD-160": "ripemd160",
      BLAKE2s: "blake2s256",
      BLAKE2b: "blake2b512",
    })) {
      for (const length of [0, 1, 63, 64, 65, 127, 128, 129, data.length]) {
        const input = data.subarray(0, length);
        const expected = createHash(native).update(input).digest("hex");
        assert.equal(hex(await api.digestBytes(input, profile)), expected);
        assert.equal(
          hex(await api.digestStream([input.subarray(0, 17), input.subarray(17)], profile)),
          expected,
        );
      }
    }
    for (const profile of ["SHAKE128", "SHAKE256"]) {
      for (const length of [0, 1, 137, 335, 65537]) {
        const expected = createHash(profile.toLowerCase(), { outputLength: length })
          .update(data)
          .digest("hex");
        assert.equal(hex(await api.xofBytes(data, profile, length)), expected);
        assert.equal(hex(await api.digestStream([data], profile, { outputLength: length })), expected);
      }
    }
    assert.equal(
      hex(await api.digestBytes(Buffer.alloc(0), "BLAKE3")),
      "af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262",
    );
    assert.equal(
      hex(await api.digestBytes(Buffer.from("abc"), "BLAKE3")),
      "6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85",
    );
    const key = data.subarray(0, 80);
    assert.equal(
      hex(await api.hmacBytes(data, key, "HmacRIPEMD160")),
      createHmac("ripemd160", key).update(data).digest("hex"),
    );
    await assert.rejects(api.xofBytes(data, "SHAKE128", -1));
    await assert.rejects(api.digestBytes(data, "BLAKE2b", { outputLength: 65 }));
  });
  test(entry + " RFC 7748, RFC 8032 and Node interoperability", async () => {
    const crypto = require("node:crypto");
    const from = (s) => Buffer.from(s, "hex");
    const scalar = from("77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a");
    assert.equal(
      hex(await api.x25519PublicKey(scalar)),
      "8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a",
    );
    await assert.rejects(api.x25519(scalar, Buffer.alloc(32)));
    const seed = from("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60");
    const pk = await api.ed25519PublicKey(seed),
      msg = Buffer.alloc(0);
    assert.equal(hex(pk), "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a");
    const sig = await api.ed25519Sign(seed, msg);
    assert.equal(
      hex(sig),
      "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b",
    );
    assert.equal(await api.ed25519Verify(pk, msg, sig), true);
    assert.equal(await api.ed25519Verify(pk, Buffer.from([1]), sig), false);
    assert.equal(await api.ed25519Verify(Buffer.alloc(32), msg, sig), false);
    const peer = crypto.generateKeyPairSync("ed25519"),
      data = crypto.randomBytes(195);
    const raw = peer.publicKey.export({ type: "spki", format: "der" }).subarray(-32);
    const peerSig = crypto.sign(null, data, peer.privateKey);
    assert.equal(await api.ed25519Verify(raw, data, peerSig), true);
    peerSig.fill(255, 32);
    assert.equal(await api.ed25519Verify(raw, data, peerSig), false);
    const alice = await api.generateX25519KeyPair(),
      bob = crypto.generateKeyPairSync("x25519");
    const prefix = from("302a300506032b656e032100");
    const key = crypto.createPublicKey({
      key: Buffer.concat([prefix, alice.publicKey]),
      format: "der",
      type: "spki",
    });
    assert.equal(
      hex(
        await api.x25519(
          alice.privateKey,
          bob.publicKey.export({ type: "spki", format: "der" }).subarray(-32),
        ),
      ),
      hex(crypto.diffieHellman({ privateKey: bob.privateKey, publicKey: key })),
    );
  });
  for (const [profile, gen, sign, verify] of [
    ["ml-dsa-65", "generateMlDsa65KeyPair", "mlDsa65Sign", "mlDsa65Verify"],
    ["slh-dsa-shake-128s", "generateSlhDsaShake128sKeyPair", "slhDsaShake128sSign", "slhDsaShake128sVerify"],
  ])
    test(entry + " " + profile + " context and peer exchange", async (t) => {
      const crypto = require("node:crypto"),
        msg = Buffer.from("test"),
        ctx = Buffer.from("context");
      const k = await api[gen](),
        sig = await api[sign](k.privateKey, msg, ctx);
      assert.equal(await api[verify](k.publicKey, msg, sig, ctx), true);
      assert.equal(await api[verify](k.publicKey, msg, sig), false);
      await t.test("OpenSSL signature exchange", { skip: signaturesAvailable[profile] ? false : "Host lacks context-aware " + profile }, async () => {
        const peer = crypto.generateKeyPairSync(profile);
        const der = peer.publicKey.export({ type: "spki", format: "der" });
        const pk = crypto.createPublicKey({
          key: Buffer.concat([der.subarray(0, -k.publicKey.length), k.publicKey]),
          type: "spki",
          format: "der",
        });
        assert.equal(crypto.verify(null, msg, { key: pk, context: ctx }, sig), true);
        const peerSig = crypto.sign(null, msg, { key: peer.privateKey, context: ctx });
        assert.equal(await api[verify](der.subarray(-k.publicKey.length), msg, peerSig, ctx), true);
      });
      sig[sig.length - 1] ^= 1;
      assert.equal(await api[verify](k.publicKey, msg, sig, ctx), false);
      await assert.rejects(api[sign](k.privateKey, msg, Buffer.alloc(256)));
    });
  for (const v of require("../__tests__/fixtures/hpke-inventory.json"))
    test(entry + " " + v.suite + " HPKE vectors", async () => {
      // RFC 9180 A.1 through A.3 and draft-ietf-hpke-pq-05 A.5, Base mode, sequence zero.
      const from = (s) => Buffer.from(s, "hex"),
        packet = from(v.enc + v.ct);
      assert.equal(hex(await api.hpkeOpen(v.suite, from(v.skRm), packet, from(v.info), from(v.aad))), v.pt);
      const receiver = await api.setupHpkeRecipient(v.suite, from(v.skRm), from(v.enc), from(v.info));
      assert.equal(
        hex(await receiver.exportSecret(from(v.export.exporter_context), 32)),
        v.export.exported_value,
      );
      const bad = from(v.ct);
      bad[0] ^= 1;
      await assert.rejects(receiver.open(bad, from(v.aad)));
      const records = await Promise.all([
        receiver.open(from(v.ct), from(v.aad)),
        receiver.open(from(v.next.ct), from(v.next.aad)),
      ]);
      assert.deepEqual(records.map(hex), [v.pt, v.next.pt]);
      receiver.close();
      await assert.rejects(receiver.open(from(v.ct)));
      const keys = await api.generateHpkeKeyPair(v.suite);
      const sender = await api.setupHpkeSender(v.suite, keys.publicKey);
      const recv = await api.setupHpkeRecipient(v.suite, keys.privateKey, sender.enc);
      const packets = await Promise.all([sender.seal(from(v.pt)), sender.seal(from(v.pt))]);
      assert.notEqual(hex(packets[0]), hex(packets[1]));
      assert.deepEqual((await Promise.all(packets.map((packet) => recv.open(packet)))).map(hex), [
        v.pt,
        v.pt,
      ]);
      assert.equal(
        hex(await sender.exportSecret(from(v.info), 65)),
        hex(await recv.exportSecret(from(v.info), 65)),
      );
      sender.close();
      recv.close();
      await assert.rejects(sender.seal(from(v.pt)));
      const fresh = await api.hpkeSeal(v.suite, keys.publicKey, from(v.pt), from(v.info), from(v.aad));
      assert.equal(hex(await api.hpkeOpen(v.suite, keys.privateKey, fresh, from(v.info), from(v.aad))), v.pt);
      fresh[fresh.length - 1] ^= 1;
      await assert.rejects(api.hpkeOpen(v.suite, keys.privateKey, fresh, from(v.info), from(v.aad)));
    });
  test(entry + " libsodium stream, rekey, final and tamper handling", async () => {
    const f = require("../__tests__/fixtures/secretstream.json"),
      from = (s) => Buffer.from(s, "hex");
    const receiver = await api.createSecretStreamPull(from(f.key), from(f.header));
    for (const r of f.records) {
      const got = receiver.pull(from(r.packet), from(r.aad));
      assert.equal(got.tag, r.tag);
      assert.equal(hex(got.message), r.message);
    }
    receiver.finish();
    assert.throws(() => receiver.pull(Buffer.alloc(17)));
    const push = await api.createSecretStreamPush(from(f.key)),
      pull = await api.createSecretStreamPull(from(f.key), push.header);
    for (const r of f.records) {
      const packet = push.push(from(r.message), r.tag, from(r.aad)),
        bad = packet.slice();
      bad[0] ^= 1;
      assert.throws(() => pull.pull(bad, from(r.aad)));
      assert.equal(hex(pull.pull(packet, from(r.aad)).message), r.message);
    }
    push.finish();
    pull.finish();
    const truncated = await api.createSecretStreamPull(from(f.key), from(f.header));
    assert.throws(() => truncated.finish());
  });
  test(entry + " P-256 ECDH and ECDSA against OpenSSL", async () => {
    const crypto = require("node:crypto"),
      k = await api.generateP256KeyPair(),
      msg = Buffer.from("p256");
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.setPrivateKey(k.privateKey);
    assert.equal(hex(ecdh.getPublicKey()), hex(k.publicKey));
    const peer = crypto.createECDH("prime256v1");
    peer.generateKeys();
    assert.equal(
      hex(peer.computeSecret(k.publicKey)),
      hex(await api.p256Agree(k.privateKey, peer.getPublicKey())),
    );
    const jwk = {
      kty: "EC",
      crv: "P-256",
      x: Buffer.from(k.publicKey.slice(1, 33)).toString("base64url"),
      y: Buffer.from(k.publicKey.slice(33)).toString("base64url"),
      d: Buffer.from(k.privateKey).toString("base64url"),
    };
    const key = crypto.createPrivateKey({ key: jwk, format: "jwk" }),
      opts = { key, dsaEncoding: "ieee-p1363" };
    assert.equal(crypto.verify("sha256", msg, opts, await api.p256Sign(k.privateKey, msg)), true);
    const sig = crypto.sign("sha256", msg, opts);
    assert.equal(await api.p256Verify(k.publicKey, msg, sig), true);
    assert.equal(await api.p256Verify(k.publicKey, Buffer.alloc(0), sig), false);
    await assert.rejects(api.p256Agree(k.privateKey, Buffer.alloc(65)));
    await assert.rejects(api.p256PublicKey(Buffer.alloc(32)));
  });
  test(entry + " RSA-PSS, OAEP and JWK exchange", async () => {
    const c = require("node:crypto"),
      msg = Buffer.from("rsa-interop"),
      label = Buffer.from("label");
    const peer = c.generateKeyPairSync("rsa", { modulusLength: 2048 }),
      jwk = peer.privateKey.export({ format: "jwk" });
    const pss = { key: peer.privateKey, padding: c.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 };
    assert.equal(c.verify("sha256", msg, pss, await api.rsaPssSign(jwk, msg)), true);
    const sig = c.sign("sha256", msg, pss);
    assert.equal(await api.rsaPssVerify(jwk, msg, sig), true);
    sig[0] ^= 1;
    assert.equal(await api.rsaPssVerify(jwk, msg, sig), false);
    const oaep = { key: peer.privateKey, oaepHash: "sha256", oaepLabel: label };
    assert.equal(hex(c.privateDecrypt(oaep, await api.rsaOaepEncrypt(jwk, msg, label))), hex(msg));
    const ct = c.publicEncrypt(oaep, msg);
    assert.equal(hex(await api.rsaOaepDecrypt(jwk, ct, label)), hex(msg));
    await assert.rejects(api.rsaOaepDecrypt(jwk, ct), /decryption failed/);
    await assert.rejects(api.rsaOaepEncrypt(jwk, Buffer.alloc(191)));
    await assert.rejects(api.rsaOaepDecrypt({ ...jwk, alg: "PS256" }, ct, label));
    const pair = await api.generateRsaKeyPair("PS256", 2048);
    const key = c.createPrivateKey({ key: pair.privateKey, format: "jwk" });
    assert.equal(c.verify("sha256", msg, { ...pss, key }, await api.rsaPssSign(pair.privateKey, msg)), true);
  });
  test(entry + " ML-KEM-768 encapsulation and implicit rejection", async (t) => {
    const crypto = require("node:crypto");
    const { privateKey, publicKey } = await api.generateMlKem768KeyPair();
    const { ciphertext, sharedSecret } = await api.mlKem768Encapsulate(publicKey);
    assert.equal(hex(await api.mlKem768Decapsulate(privateKey, ciphertext)), hex(sharedSecret));
    await t.test("OpenSSL KEM exchange", { skip: kemAvailable ? false : "Host lacks ML-KEM-768" }, async () => {
      const prefix = Buffer.from("308204b2300b0609608648016503040402038204a100", "hex");
      const peer = crypto.encapsulate(
        crypto.createPublicKey({ key: Buffer.concat([prefix, publicKey]), format: "der", type: "spki" }),
      );
      assert.equal(hex(await api.mlKem768Decapsulate(privateKey, peer.ciphertext)), hex(peer.sharedKey));
      const keys = crypto.generateKeyPairSync("ml-kem-768");
      const ours = await api.mlKem768Encapsulate(
        keys.publicKey.export({ type: "spki", format: "der" }).subarray(-1184),
      );
      assert.equal(hex(crypto.decapsulate(keys.privateKey, ours.ciphertext)), hex(ours.sharedSecret));
    });
    ciphertext[2] ^= 4;
    const fallback = createHash("shake256", { outputLength: 32 })
      .update(privateKey.subarray(-32))
      .update(ciphertext)
      .digest();
    assert.equal(hex(await api.mlKem768Decapsulate(privateKey, ciphertext)), hex(fallback));
    publicKey.fill(255);
    await assert.rejects(api.mlKem768Encapsulate(publicKey));
    await assert.rejects(api.mlKem768Decapsulate(privateKey, ciphertext.subarray(1)));
  });
  test(entry + " Argon2id variable memory, tag sizes and segment boundaries", { skip: argonAvailable ? false : "Host lacks Argon2id" }, async () => {
    const { argon2Sync } = require("node:crypto");
    const password = Buffer.alloc(13, 43),
      salt = Buffer.alloc(17, 91);
    for (const [memoryKiB, lanes, length] of [
      [33, 2, 4],
      [1037, 1, 65],
      [3110, 3, 100],
    ]) {
      const got = await api.argon2id(password, salt, { memoryKiB, lanes, passes: 2, length });
      const expected = argon2Sync("argon2id", {
        message: password,
        nonce: salt,
        memory: memoryKiB,
        parallelism: lanes,
        passes: 2,
        tagLength: length,
      });
      assert.equal(hex(got), hex(expected));
    }
  });
  test(entry + " HKDF, PBKDF2 and RFC 9106 Argon2id", async () => {
    const key = Buffer.alloc(99, 7),
      salt = Buffer.alloc(16, 2),
      info = Buffer.from("context");
    assert.equal(
      hex(await api.hkdfSha256(key, salt, info, 99)),
      hex(hkdfSync("sha256", key, salt, info, 99)),
    );
    assert.equal(
      hex(await api.pbkdf2(key, salt, { prf: "HMAC-SHA256", iterations: 2049, length: 37 })),
      hex(pbkdf2Sync(key, salt, 2049, 37, "sha256")),
    );
    const policy = { memoryKiB: 32, passes: 3, lanes: 4, length: 32 };
    const tag = await api.argon2id(Buffer.alloc(32, 1), salt, {
      ...policy,
      secret: Buffer.alloc(8, 3),
      associatedData: Buffer.alloc(12, 4),
    });
    assert.equal(hex(tag), "0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659");
    const record = await api.hashPassword(key, policy);
    assert.equal(await api.verifyPassword(key, record), true);
    assert.equal(await api.verifyPassword(salt, record), false);
    assert.equal(api.passwordNeedsRehash(record, policy), false);
    assert.equal(api.passwordNeedsRehash(record), true);
    await assert.rejects(api.verifyPassword(key, record.replace("m=32", "m=999999999")));
    await assert.rejects(api.verifyPassword(key, record + "\n"));
  });
}
