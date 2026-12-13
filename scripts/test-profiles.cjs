const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const hex = (bytes) => Buffer.from(bytes).toString("hex");
const from = (text) => Buffer.from(text, "hex");
const msg = Buffer.from("interoperable cryptography");
const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
for (const suffix of ["", "/wasm"]) {
  const core = require("react-hash/core" + suffix);
  const aead = require("react-hash/aead" + suffix);
  const backend = suffix || "/core";
  test(backend + " AES-128-GCM packets exchange with OpenSSL", async () => {
    const key = aead.generateKey("AES-128-GCM"),
      aad = Buffer.from("context");
    assert.equal(key.length, 16);
    const packet = await aead.encrypt("AES-128-GCM", key, msg, aad);
    const iv = packet.slice(0, 12),
      cipher = crypto.createCipheriv("aes-128-gcm", key, iv);
    cipher.setAAD(aad);
    const expected = Buffer.concat([iv, cipher.update(msg), cipher.final(), cipher.getAuthTag()]);
    assert.equal(hex(packet), hex(expected));
    assert.equal(hex(await aead.decrypt("AES-128-GCM", key, expected, aad)), hex(msg));
    await assert.rejects(aead.decrypt("AES-128-GCM", key, expected));
    await assert.rejects(aead.encrypt("AES-128-GCM", Buffer.alloc(32), msg));
  });
  test(backend + " AES key wrap known answers, integrity and boundaries", async () => {
    // RFC 3394 section 4.1 and RFC 5649 section 6 (including its single-block special case).
    for (const [profile, kek, input, expected] of [
      [
        "AES-KW",
        "000102030405060708090a0b0c0d0e0f",
        "00112233445566778899aabbccddeeff",
        "1fa68b0a8112b447aef34bd8fb5a7b829d3e862371d2cfe5",
      ],
      [
        "AES-KWP",
        "5840df6e29b02af1ab493b705bf16ea1ae8338f4dcc176a8",
        "c37b7e6492584340bed12207808941155068f738",
        "138bdeaa9b8fa7fc61f97742e72248ee5ae6ae5360d1ae6a5f54f373fa543b6a",
      ],
      [
        "AES-KWP",
        "5840df6e29b02af1ab493b705bf16ea1ae8338f4dcc176a8",
        "466f7250617369",
        "afbeb0f07dfbf5419200f2ccb50bb24f",
      ],
    ]) {
      const out = await core.aesWrapKey(profile, from(kek), from(input));
      assert.equal(hex(out), expected);
      assert.equal(hex(await core.aesUnwrapKey(profile, from(kek), from(expected))), input);
      out[0] ^= 1;
      await assert.rejects(core.aesUnwrapKey(profile, from(kek), out));
    }
    for (const size of [16, 24, 32]) {
      const kek = Buffer.alloc(size, 97);
      for (const n of [1, 8, 9, 16, 23, 24]) {
        const key = Buffer.alloc(n, n);
        const cipher = crypto.createCipheriv("id-aes" + size * 8 + "-wrap-pad", kek, from("a65959a6"));
        const expected = Buffer.concat([cipher.update(key), cipher.final()]);
        assert.equal(hex(await core.aesWrapKey("AES-KWP", kek, key)), hex(expected));
        assert.equal(hex(await core.aesUnwrapKey("AES-KWP", kek, expected)), hex(key));
      }
    }
    // Produce authenticated AES blocks containing invalid KWP length, prefix or padding.
    for (const block of [
      "a65959a6000000000000000000000000",
      "a65959a6000000090000000000000000",
      "a65959a600000001aa00000000000001",
      "a75959a600000008aabbccddeeff0011",
    ]) {
      const kek = Buffer.alloc(16),
        aes = crypto.createCipheriv("aes-128-ecb", kek, null);
      aes.setAutoPadding(false);
      const wrapped = Buffer.concat([aes.update(from(block)), aes.final()]);
      await assert.rejects(core.aesUnwrapKey("AES-KWP", kek, wrapped));
    }
    await assert.rejects(core.aesWrapKey("AES-KW", Buffer.alloc(16), Buffer.alloc(8)));
    await assert.rejects(core.aesWrapKey("AES-KWP", Buffer.alloc(16), Buffer.alloc(0)));
  });
  test(backend + " SHA-384/512 KDFs match OpenSSL", async () => {
    const password = Buffer.alloc(145, 17),
      salt = Buffer.from("salt"),
      info = Buffer.from("info");
    for (const bits of [384, 512]) {
      const hash = "sha" + bits,
        size = bits / 8,
        fn = core["hkdfSha" + bits];
      assert.equal((await fn(password, salt, info, 0)).length, 0);
      for (const length of [size, size + 17]) {
        assert.equal(
          hex(await fn(password, salt, info, length)),
          hex(crypto.hkdfSync(hash, password, salt, info, length)),
        );
      }
      await assert.rejects(fn(password, salt, info, size * 255 + 1));
      for (const iterations of [1, 5]) {
        const options = { prf: "HMAC-SHA" + bits, iterations, length: size + 17 };
        const promise = core.pbkdf2(password, salt, options);
        assert.equal(
          hex(await promise),
          hex(crypto.pbkdf2Sync(password, salt, iterations, options.length, hash)),
        );
      }
    }
  });
  test(backend + " FIPS SHA-3 HMAC and SP 800-185 samples", async () => {
    const key = Uint8Array.from({ length: 32 }, (_, i) => i + 64),
      input = Uint8Array.of(0, 1, 2, 3);
    for (const [bits, expectedCshake, expectedKmac] of [
      [
        128,
        "c1c36925b6409a04f1b504fcbca9d82b4017277cb5ed2b2065fc1d3814d5aaf5",
        "3b1fba963cd8b0b59e8c1a6d71888b7143651af8ba0a7070c0979e2811324aa5",
      ],
      [
        256,
        "d008828e2b80ac9d2218ffee1d070c48b8e4c87bff32c9699d5b6896eee0edd164020e2be0560858d9c00c037e34a96937c561a74c412bb4c746469527281c8c",
        "20c570c31346f703c9ac36c61c03cb64c3970d0cfc787e9b79599d273a68d2f7f69d4cc3de9d104a351689f27cf6f5951f0103f33f4f24871024d9c27773a8dd",
      ],
    ]) {
      const length = bits / 4;
      assert.equal(
        hex(await core["cshake" + bits](input, length, undefined, Buffer.from("Email Signature"))),
        expectedCshake,
      );
      assert.equal(
        hex(await core["kmac" + bits](key, input, length, Buffer.from("My Tagged Application"))),
        expectedKmac,
      );
      assert.equal(
        hex(await core["cshake" + bits](msg, 217)),
        hex(await core.xofBytes(msg, "SHAKE" + bits, 217)),
      );
      const name = "HMAC-SHA3-" + bits * 2,
        secret = Buffer.alloc(155, 17),
        bytes = Buffer.alloc(65537, 3);
      const tag = crypto
        .createHmac("sha3-" + bits * 2, secret)
        .update(bytes)
        .digest();
      assert.equal(hex(await core.hmacBytes(bytes, secret, name)), hex(tag));
      assert.equal(await core.verifyHmac(bytes, secret, name, tag), true);
      const expected = crypto
        .createHmac("sha3-" + bits * 2, "key")
        .update("text")
        .digest("hex");
      assert.deepEqual(await core.JSHmacBatch(["text", "text"], "key", name), [expected, expected]);
    }
  });
  test(backend + " RS256 verifies exact encoding and wider PSS exchanges with OpenSSL", async () => {
    const pub = rsa.publicKey.export({ format: "jwk" }),
      priv = rsa.privateKey.export({ format: "jwk" });
    const sig = crypto.sign("sha256", msg, rsa.privateKey);
    assert.equal(await core.rs256Verify({ ...pub, alg: "RS256", use: "sig" }, msg, sig), true);
    assert.equal(await core.rs256Verify(pub, Buffer.alloc(0), sig), false);
    await assert.rejects(core.rs256Verify({ ...pub, alg: "PS256" }, msg, sig));
    for (const bits of [384, 512]) {
      const alg = "PS" + bits,
        hash = "sha" + bits;
      const options = { padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: bits / 8 };
      const peer = crypto.sign(hash, msg, { ...options, key: rsa.privateKey });
      assert.equal(await core.rsaPssVerify({ ...pub, alg }, msg, peer, alg), true);
      assert.equal(await core.rs256Verify(pub, msg, peer), false);
      const local = await core.rsaPssSign({ ...priv, alg }, msg, alg);
      assert.ok(crypto.verify(hash, msg, { ...options, key: rsa.publicKey }, local));
    }
  });
  test(backend + " P-384 and P-521 keys, agreement and signatures exchange with OpenSSL", async () => {
    for (const [bits, hash] of [
      [384, "sha384"],
      [521, "sha512"],
    ]) {
      const name = "P-" + bits,
        prefix = "p" + bits,
        size = Math.ceil(bits / 8);
      const pair = await core["generateP" + bits + "KeyPair"]();
      const ecdh = crypto.createECDH("secp" + bits + "r1");
      ecdh.generateKeys();
      assert.equal(
        hex(await core[prefix + "Agree"](pair.privateKey, ecdh.getPublicKey())),
        hex(ecdh.computeSecret(pair.publicKey)),
      );
      assert.equal(
        hex(
          await core[prefix + "PublicKey"](
            ecdh.getPrivateKey().length === size
              ? ecdh.getPrivateKey()
              : from(
                  ecdh
                    .getPrivateKey()
                    .toString("hex")
                    .padStart(size * 2, "0"),
                ),
          ),
        ),
        hex(ecdh.getPublicKey()),
      );
      const pub = crypto.createPublicKey({
        key: Buffer.from(core.exportSpki(name, pair.publicKey)),
        type: "spki",
        format: "der",
      });
      const priv = crypto.createPrivateKey({
        key: Buffer.from(core.exportPkcs8(name, pair.privateKey)),
        type: "pkcs8",
        format: "der",
      });
      assert.equal(
        hex(core.importPkcs8(name, priv.export({ format: "der", type: "pkcs8" }))),
        hex(pair.privateKey),
      );
      const sig = await core[prefix + "Sign"](pair.privateKey, msg);
      assert.equal(sig.length, size * 2);
      assert.ok(crypto.verify(hash, msg, { key: pub, dsaEncoding: "ieee-p1363" }, sig));
      const peer = crypto.sign(hash, msg, { key: priv, dsaEncoding: "ieee-p1363" });
      assert.ok(await core[prefix + "Verify"](pair.publicKey, msg, peer));
      peer[0] ^= 1;
      assert.equal(await core[prefix + "Verify"](pair.publicKey, msg, peer), false);
      await assert.rejects(core[prefix + "Agree"](pair.privateKey, Buffer.alloc(2 * size + 1)));
    }
  });
  test(backend + " validates NIST curve keys at the DER import boundary", async () => {
    for (const bits of [256, 384, 521]) {
      const name = "P-" + bits, size = Math.ceil(bits / 8);
      const peer = crypto.generateKeyPairSync("ec", {namedCurve: name});
      const pub = peer.publicKey.export({type:"spki", format:"der"});
      const priv = peer.privateKey.export({type:"pkcs8", format:"der"});
      const point = core.importSpki(name, pub), scalar = core.importPkcs8(name, priv);
      assert.deepEqual(await core["p"+bits+"PublicKey"](scalar), point);
      const badPoint = Buffer.from(pub);
      badPoint.fill(0, badPoint.length - 2 * size);
      assert.throws(() => core.importSpki(name, badPoint));
      for (const value of [0, 255]) {
        const der = Buffer.from(priv), offset = der.indexOf(scalar);
        assert.ok(offset >= 0);
        der.fill(value, offset, offset + size);
        assert.throws(() => core.importPkcs8(name, der));
      }
      const mismatch = Buffer.from(priv), offset = mismatch.indexOf(point);
      assert.ok(offset >= 0, "OpenSSL includes the RFC 5915 public point");
      mismatch.set((await core["generateP"+bits+"KeyPair"]()).publicKey, offset);
      assert.throws(() => core.importPkcs8(name, mismatch));
    }
  });

  test(backend + " rejects invalid lengths before snapshotting the input", async () => {
    const key = rsa.publicKey.export({format:"jwk"}), secret = rsa.privateKey.export({format:"jwk"});
    const invalid = new Uint8Array(1024);
    // Track copies of this specific buffer without allocating a giant test input.
    let copies = 0;
    const original = Uint8Array.prototype.slice;
    Uint8Array.prototype.slice = function (...args) {
      if (this.buffer === invalid.buffer) copies++;
      return original.apply(this, args);
    };
    try {
      assert.equal(await core.ed25519Verify(new Uint8Array(32), invalid, invalid), false);
      assert.equal(await core.p384Verify(new Uint8Array(97), invalid, invalid), false);
      assert.equal(await core.rs256Verify(key, invalid, invalid), false);
      assert.equal(await core.rsaPssVerify(key, invalid, invalid), false);
      await assert.rejects(core.rsaOaepEncrypt(key, invalid));
      await assert.rejects(core.rsaOaepDecrypt(secret, invalid));
      assert.equal(copies, 0);
    } finally { Uint8Array.prototype.slice = original; }
  });

}
