const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const vm = require("node:vm");
const { buildSync } = require("esbuild");
const { entries, hooks } = require("./algorithm-entries.cjs");
const core = require("react-hash/core");
const aead = require("react-hash/aead");
const load = name => require("react-hash/" + name);
const input = Uint8Array.of(0, 1, 2, 3, 4, 5, 6);
const message = new DataView(input.buffer, 2, 4);
const capital = name => name[0].toUpperCase() + name.slice(1);

test("all catalog paths and existing hooks resolve from the package", async () => {
  for (const name of Object.keys(load("hooks/wasm"))) assert.ok(hooks.has(name), name);
  for (const path of [...entries.keys(), ...[...hooks.keys()].map(name => "hooks/" + name)]) {
    const namespace = await import("react-hash/" + path);
    assert.ok(Object.keys(namespace).length, path);
    for (const name of Object.keys(load(path))) assert.equal(namespace[name], load(path)[name], path + "/" + name);
  }
});

test("fixed digests, XOFs and MACs match the existing byte APIs", async () => {
  for (const profile of Object.values(core.CONSTANTS.HashAlgorithms)) {
    if (profile === "MD2") continue;
    const name = ["keccak", "SHA3"].includes(profile) ? "keccak512" :
      profile.toLowerCase().replace(/^sha-/, "sha").replace("/", "-").replace("ripemd-", "ripemd");
    const digest = load(name)[name.replace("-", "_")];
    assert.deepEqual(await digest(message), await core.digestBytes(message, profile), name);
    if (profile.startsWith("BLAKE")) {
      assert.deepEqual(await digest(message, 13), await core.digestBytes(message, profile, { outputLength: 13 }));
    }
  }
  for (const bits of [128, 256]) {
    const name = "shake" + bits;
    assert.deepEqual(await load(name)[name](message, 51), await core.xofBytes(message, name.toUpperCase(), 51));
  }
  for (const [name, profile] of [
    ...["MD5", "SHA1", "SHA224", "SHA256", "SHA384", "SHA512", "RIPEMD160"].map(p => [p.toLowerCase(), "Hmac" + p]),
    ["keccak512", "HmacSHA3"], ["sha3-256", "HMAC-SHA3-256"], ["sha3-512", "HMAC-SHA3-512"],
  ]) {
    const mac = load("hmac-" + name)["hmac" + capital(name.replace("-", "_"))];
    assert.deepEqual(await mac(message, input), await core.hmacBytes(message, input, profile));
  }
});

test("fixed AEAD profiles share keys, senders and packet layout with the aggregate", async () => {
  for (const [path, profile] of [["aes128-gcm","AES-128-GCM"],["aes256-gcm","AES-256-GCM"],
    ["chacha20-poly1305","ChaCha20-Poly1305"],["xchacha20-poly1305","XChaCha20-Poly1305"]]) {
    const api = load(path);
    for (const key of [api.generateKey(), aead.generateKey(profile)]) {
      const raw = key.exportKey?.() ?? key;
      assert.deepEqual(await api.decrypt(raw, await aead.encrypt(profile, key, input)), input);
      assert.deepEqual(await aead.decrypt(profile, raw, await api.encrypt(key, input)), input);
      if (api.prepareAesGcmKey) {
        const handle = await api.prepareAesGcmKey(key);
        try { assert.deepEqual(await api.decrypt(raw, await handle.encrypt(input)), input); }
        finally { handle.close(); }
      }
    }
  }
});

test("derivation, key wrapping and authenticated streams use interoperable narrow kernels", async () => {
  for (const bits of [256, 384, 512]) {
    const name = "hkdfSha" + bits, options = { iterations: 2, length: 19 };
    assert.deepEqual(await load("hkdf-sha" + bits)[name](input,input,input,19), await core[name](input,input,input,19));
    assert.deepEqual(await load("pbkdf2-sha" + bits).pbkdf2(input,input,options),
      await core.pbkdf2(input,input,{ ...options, prf: "HMAC-SHA" + bits }));
  }
  const raw = new Uint8Array(32);
  for (const profile of ["AES-KW", "AES-KWP"]) {
    const api = load(profile.toLowerCase());
    assert.deepEqual(await api.aesUnwrapKey(raw, await core.aesWrapKey(profile,raw,raw)),raw);
    assert.deepEqual(await core.aesUnwrapKey(profile,raw,await api.aesWrapKey(raw,raw)),raw);
  }
  const stream = await load("secretstream").createSecretStreamPush(raw);
  const pull = await core.createSecretStreamPull(raw, stream.header);
  try { assert.deepEqual(pull.pull(stream.push(input,3)).message,input); }
  finally { stream.close(); pull.close(); }
  const options = { memoryKiB: 32, passes: 1, lanes: 1, length: 18 }, salt = new Uint8Array(16);
  assert.deepEqual(await load("argon2id").argon2id(input,salt,options),await core.argon2id(input,salt,options));
});

test("browser AES-GCM entries authenticate packets without Web Crypto subtle", async (t) => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, "crypto", descriptor);
    else delete globalThis.crypto;
  });
  Object.defineProperty(globalThis, "crypto", {
    configurable: true, value: { getRandomValues: crypto.webcrypto.getRandomValues.bind(crypto.webcrypto) },
  });
  // GCM known answers for a zero key, 96-bit zero nonce and one zero block.
  for (const [bits, expected] of [
    [128, "0388dace60b6a392f328c2b971b2fe78ab6e47d42cec13bdf53a67b21257bddf"],
    [256, "cea7403d4d606b6e074ec5d3baf39d18d0d1c8a799996bf0265b98b5d48ab919"],
  ]) {
    const { outputFiles } = buildSync({
      stdin: { contents: `export * from "react-hash/aes${bits}-gcm"`, resolveDir: process.cwd() },
      bundle: true, platform: "browser", format: "iife", globalName: "entry", write: false,
    });
    const api = vm.runInThisContext(`(() => { ${outputFiles[0].text}\nreturn entry; })()`);
    const key = Buffer.alloc(bits / 8), plain = new Uint8Array(16);
    const vector = Buffer.concat([Buffer.alloc(12), Buffer.from(expected, "hex")]);
    assert.deepEqual(await api.decrypt(key, vector), plain);
    const handle = await api.prepareAesGcmKey(key);
    try {
      const packet = await handle.encrypt(plain, input);
      const peer = crypto.createDecipheriv(`aes-${bits}-gcm`, key, packet.subarray(0, 12));
      peer.setAAD(input);
      peer.setAuthTag(packet.subarray(-16));
      assert.deepEqual(Buffer.concat([peer.update(packet.subarray(12, -16)), peer.final()]), Buffer.from(plain));
      packet[packet.length - 1] ^= 1;
      await assert.rejects(handle.decrypt(packet, input));
      await assert.rejects(api.decrypt(key, packet, input));
      // This crosses the portable kernel's initial 64 KiB memory page.
      const large = Buffer.alloc(65537, 0xa5);
      const nonce = Buffer.alloc(12, 0x34);
      const cipher = crypto.createCipheriv(`aes-${bits}-gcm`, key, nonce);
      cipher.setAAD(input);
      const largePacket = Buffer.concat([nonce, cipher.update(large), cipher.final(), cipher.getAuthTag()]);
      assert.deepEqual(Buffer.from(await handle.decrypt(largePacket, input)), large);
    } finally { handle.close(); }
  }
});

test("narrow password records and selectable PBKDF2 match Node's KDFs", async () => {
  const { pbkdf2 } = load("pbkdf2");
  for (const bits of [256, 384, 512]) {
    const tag = await pbkdf2(input, message, { iterations: 3, length: 17, prf: "HMAC-SHA" + bits });
    assert.deepEqual(Buffer.from(tag), crypto.pbkdf2Sync(input, message, 3, 17, "sha" + bits));
  }
  const api = load("argon2id");
  const options = { memoryKiB: 32, passes: 2, lanes: 1, length: 24 };
  const record = await api.hashPassword(input, options);
  const fields = record.split("$");
  assert.deepEqual(fields.slice(0, 4), ["", "argon2id", "v=19", "m=32,t=2,p=1"]);
  const salt = Buffer.from(fields[4], "base64");
  assert.equal(salt.length, 16);
  if (typeof crypto.argon2Sync === "function") {
    assert.deepEqual(Buffer.from(fields[5], "base64"), crypto.argon2Sync("argon2id", {
      message: input, nonce: salt, parallelism: 1, memory: 32, passes: 2, tagLength: 24,
    }));
  }
  assert.equal(await api.verifyPassword(input, record), true);
  assert.equal(await api.verifyPassword(Uint8Array.of(99), record), false);
  assert.equal(api.passwordNeedsRehash(record, options), false);
  await assert.rejects(api.verifyPassword(input, "invalid"));
});

test("per-family keys and signatures exchange with the aggregate", async () => {
  for (const [path, name] of [["p256","p256"],["p384","p384"],["p521","p521"],["ed25519","ed25519"],
    ["ml-dsa65","mlDsa65"],["slh-dsa-shake128s","slhDsaShake128s"]]) {
    const api = load(path), keys = await api["generate"+capital(name)+"KeyPair"]();
    const signature = await api[name+"Sign"](keys.privateKey, input);
    assert.equal(await core[name+"Verify"](keys.publicKey,input,signature),true,path);
    assert.equal(await api[name+"Verify"](keys.publicKey,input,signature),true,path);
  }
  const x = load("x25519"), a = await x.generateX25519KeyPair(), b = await core.generateX25519KeyPair();
  assert.deepEqual(await x.x25519(a.privateKey,b.publicKey),await core.x25519(b.privateKey,a.publicKey));
  const kem = load("ml-kem768"), keys = await kem.generateMlKem768KeyPair();
  const {ciphertext,sharedSecret} = await kem.mlKem768Encapsulate(keys.publicKey);
  assert.deepEqual(await core.mlKem768Decapsulate(keys.privateKey,ciphertext),sharedSecret);
  assert.deepEqual(await kem.mlKem768Decapsulate(keys.privateKey,ciphertext),sharedSecret);
});

test("all fixed HPKE suites exchange packets", async () => {
  for (const suite of ["X25519-HKDF-SHA256-AES-128-GCM","P-256-HKDF-SHA256-AES-128-GCM",
    "X25519-HKDF-SHA256-ChaCha20Poly1305","MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05"]) {
    const api = load("hpke-" + suite.toLowerCase()), keys = await api.generateHpkeKeyPair();
    const generic = load("hpke"), pair = await generic.generateHpkeKeyPair(suite);
    for (const fixedSender of [true, false]) {
      const sender = fixedSender ? await api.setupHpkeSender(pair.publicKey, input)
        : await generic.setupHpkeSender(suite, pair.publicKey, input);
      try {
        const recipient = fixedSender ? await generic.setupHpkeRecipient(suite, pair.privateKey, sender.enc, input)
          : await api.setupHpkeRecipient(pair.privateKey, sender.enc, input);
        try {
          assert.deepEqual(await recipient.exportSecret(input, 24), await sender.exportSecret(input, 24));
          assert.deepEqual(await recipient.open(await sender.seal(input, message), message), input);
        } finally { recipient.close(); }
      } finally { sender.close(); }
    }
    const packet = await generic.hpkeSeal(suite, pair.publicKey, input, input, message);
    assert.deepEqual(await api.hpkeOpen(pair.privateKey, packet, input, message), input);
    assert.deepEqual(await generic.hpkeOpen(suite, pair.privateKey, packet, input, message), input);
    await assert.rejects(generic.hpkeOpen(suite, pair.privateKey, packet, input, Uint8Array.of(99)));
    assert.deepEqual(await core.hpkeOpen(suite,keys.privateKey,await api.hpkeSeal(keys.publicKey,input)),input,suite);
    assert.deepEqual(await api.hpkeOpen(keys.privateKey,await core.hpkeSeal(suite,keys.publicKey,input)),input,suite);
  }
  await assert.rejects(load("hpke").generateHpkeKeyPair("unknown"), /suite/i);
});

test("fixed RSA profiles interoperate with Node keys and signatures", async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pub = publicKey.export({format:"jwk"}), priv = privateKey.export({format:"jwk"});
  assert.equal(await load("rs256").rs256Verify(pub,input,crypto.sign("sha256",input,privateKey)),true);
  for (const bits of [256,384,512]) {
    const api = load("ps"+bits);
    const pair = await api.generateRsaKeyPair(2048);
    assert.equal(pair.privateKey.alg, "PS" + bits);
    assert.equal(pair.publicKey.alg, "PS" + bits);
    const signature = await api.rsaPssSign(pair.privateKey,input);
    assert.equal(await api.rsaPssVerify(pair.publicKey,input,signature),true);
    const peer = crypto.createPublicKey({ key: pair.publicKey, format: "jwk" });
    assert.equal(peer.asymmetricKeyDetails.modulusLength, 2048);
    assert.equal(crypto.verify("sha"+bits,input,{key:peer,padding:crypto.constants.RSA_PKCS1_PSS_PADDING,saltLength:bits/8},signature),true);
  }
  const oaep = load("rsa-oaep-256");
  const generated = await oaep.generateRsaKeyPair(2048);
  assert.equal(generated.publicKey.alg, "RSA-OAEP-256");
  const generatedPrivate = crypto.createPrivateKey({ key: generated.privateKey, format: "jwk" });
  const sealed = await oaep.rsaOaepEncrypt(generated.publicKey, input);
  assert.deepEqual(crypto.privateDecrypt({key:generatedPrivate,oaepHash:"sha256"}, sealed), Buffer.from(input));
  const packet = await oaep.rsaOaepEncrypt(pub,input);
  assert.deepEqual(new Uint8Array(crypto.privateDecrypt({key:privateKey,oaepHash:"sha256"},packet)),input);
  assert.deepEqual(await oaep.rsaOaepDecrypt(priv,packet),input);
});

test("every fixed algorithm and matching hook stays off the aggregate kernel and Wasm paths", () => {
  const paths = [...entries.keys()].flatMap(name => [name, "hooks/"+name]);
  const {metafile} = buildSync({entryPoints: paths.map(name => "react-hash/"+name),
    outdir: "dist/test-output", bundle:true, write:false, metafile:true, external:["react"], platform:"browser"});
  for (const path of Object.keys(metafile.inputs)) {
    assert.doesNotMatch(path, /\/wasm\/(?:cipher|digests|publickey|pq)\.generated\.js$|\/wasm-backend\.mjs$|\/JSHash\.js$/);
  }
});

test("fixed imports exclude foreign kernels, React, and selector registries from browser builds", () => {
  for (const [path, allowed] of Object.entries({
    sha256: [], "hooks/sha256": [], "hmac-sha256": [], blake3: ["blake3"],
    "aes128-gcm": ["aes128-gcm"], "chacha20-poly1305": [], "hkdf-sha256": ["sha256-prf"],
    argon2id: ["argon2id"], p256: ["prime-curve"], "ml-kem768": ["ml-kem768"],
    "hpke-p-256-hkdf-sha256-aes-128-gcm": ["sha256-prf", "prime-curve", "aes128-gcm"],
  })) {
    const { metafile } = buildSync({ stdin: { contents: `export * from "react-hash/${path}"`, resolveDir: process.cwd() },
      platform: "browser", format: "esm", bundle: true, write: false, metafile: true, external: ["react"] });
    const inputs = Object.keys(metafile.inputs);
    assert.ok(!inputs.some(f => /(?:core\.js$|JSHash\.js$)/.test(f) && !f.endsWith("/core/core.js")), path);
    const kernels = inputs.flatMap(file => file.match(/\/wasm\/([^/]+)\.generated\.js$/)?.slice(1) || []);
    assert.deepEqual(kernels.sort(),allowed.sort(),path);
    if (path.endsWith("sha256")) {
      assert.ok(!inputs.some(f => /\/(?:sha1|sha512|md5|sha3)\.js$/.test(f)),path);
    }
    const hasReact = Object.values(metafile.inputs).some(m => m.imports.some(i => i.path === "react"));
    assert.equal(hasReact,path.startsWith("hooks/"),path);
  }
});
