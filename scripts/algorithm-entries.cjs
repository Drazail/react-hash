// Each published subpath has a static import graph. The catalog is build-time only.
const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const provider = require("./algorithm-providers.cjs");
const entries = new Map();
const hooks = new Map();
const upper = name => name[0].toUpperCase() + name.slice(1);
const digestTypes = 'import type { ByteInput } from "../../core.js";\n';
const hookTypes = 'import type { ByteInput } from "../../../core.js";\n';
const codecs = '../../src/bytes/codecs.js';
const implementations = '../../src/Hash/lib/';
const bytes = '../../src/bytes/';
const action = '../../../src/Hash/Hooks/useCryptoAction.js';
const actionType = 'import type { NarrowAction } from "../contracts.js";\n';

function entry(path, js, types) {
  if (entries.has(path)) throw Error("Duplicate algorithm path " + path);
  entries.set(path, { js, types });
}

function hook(path, js, types) {
  if (hooks.has(path)) throw Error("Duplicate hook path " + path);
  hooks.set(path, { js, types });
}

function actionHooks(path, operations) {
  const names = operations.map(name => "use" + upper(name));
  hook(path,
    `import { ${operations.join(", ")} } from "../${path}.js";\n` +
    `import { useCryptoAction } from "${action}";\n` +
    operations.map((name, i) => `export function ${names[i]}() { return useCryptoAction(${name}); }`).join("\n"),
    actionType + `import type * as api from "../${path}.js";\n` +
    operations.map((name, i) => `export function ${names[i]}(): NarrowAction<typeof api.${name}>;`).join("\n"));
}

// Digest functions take the same binary inputs and return the same bytes as digestBytes.
function fixedDigest(path, name, imports, expression, length = "") {
  const parameters = length ? ", outputLength" : "";
  const typedLength = length === "required" ? ", outputLength: number" : length ? ", outputLength?: number" : "";
  entry(path,
    `${imports}\nexport async function ${name}(message${parameters}) {\n  return ${expression};\n}`,
    digestTypes + `export function ${name}(message: ByteInput${typedLength}): Promise<Uint8Array>;`);
  const hookName = "use" + upper(name);
  hook(path,
    `import { ${name} } from "../${path}.js";\n` +
    'import { useFixedDigest } from "../../../src/Hash/Hooks/useFixedDigest.js";\n' +
    `export function ${hookName}(initialMessage${parameters}) {\n  return useFixedDigest(${name}, initialMessage${parameters});\n}`,
    hookTypes + 'import type { DigestState } from "../contracts.js";\n' +
    `export function ${hookName}(initialMessage${length === "required" ? ": ByteInput | undefined" : "?: ByteInput"}${typedLength}): DigestState;`);
}

function mac(path, name, imports, expression) {
  entry(path, `${imports}\nexport async function ${name}(message, key) {\n  return ${expression};\n}`,
    digestTypes + `export function ${name}(message: ByteInput, key: ByteInput): Promise<Uint8Array>;`);
  actionHooks(path, [name]);
}
const views = `import { byteView, wordBytes } from "${codecs}";`;
for (const [path, className, file] of [
  ["md5", "MD5Algo", "md5"], ["sha1", "SHA1Algo", "sha1"], ["sha224", "SHA224Algo", "sha224"],
  ["sha256", "SHA256Algo", "sha256"], ["sha384", "SHA384Algo", "sha384"], ["sha512", "SHA512Algo", "sha512"],
  ["sha512-224", "SHA512_224Algo", "sha512t"], ["sha512-256", "SHA512_256Algo", "sha512t"],
  ["keccak512", "SHA3Algo", "sha3"],
]) {
  const name = path.replace("-", "_");
  const imports = `${views}\nimport { ${className} } from "${implementations}${file}.js";`;
  fixedDigest(path, name, imports, `wordBytes(new ${className}().finalize(byteView(message)))`);
  if (file === "sha512t") continue;
  mac("hmac-" + path, "hmac" + upper(name), imports +
    `\nimport WordArray from "${implementations}core/WordArray.js";\nimport HMAC from "${implementations}core/HMAC.js";`,
    `wordBytes(new HMAC(${className}, new WordArray(byteView(key))).finalize(byteView(message)))`);
}
for (const bits of [224, 256, 384, 512]) {
  fixedDigest("sha3-" + bits, "sha3_" + bits,
    `${views}\nimport { sha3Bytes } from "${implementations}sha3.js";`, `sha3Bytes(byteView(message), ${bits})`);
  if (bits === 256 || bits === 512) {
    mac("hmac-sha3-" + bits, "hmacSha3_" + bits, `${views}\nimport { sha3Mac } from "${bytes}sha3-macs.js";`,
      `sha3Mac(byteView(message), byteView(key), ${bits})`);
  }
}
for (const bits of [128, 256]) {
  fixedDigest("shake" + bits, "shake" + bits, `${views}\nimport { shakeBytes } from "${implementations}sha3.js";`,
    `shakeBytes(byteView(message), "SHAKE${bits}", outputLength)`, "required");
}
for (const [id, name] of ["ripemd160", "blake2s", "blake2b", "blake3"].entries()) {
  const length = id > 0;
  const imports = [provider.kernel(name), provider.impl("digest-kernel", "runDigest"), views, "let instance;"].join("\n");
  fixedDigest(name, name, imports, `runDigest(instance ||= create(), ${id + 1}, [byteView(message)]${length ? ", outputLength" : ""})`,
    length ? "optional" : "");
}
mac("hmac-ripemd160", "hmacRipemd160", [provider.kernel("ripemd160"), provider.impl("digest-kernel", "kernelMac"), views, "let instance;"].join("\n"),
  "kernelMac(instance ||= create(), 1, [byteView(message)], byteView(key))");

const hookNames = new Set();
function existingHook(name, source, operation) {
  if (hookNames.has(name)) return;
  hookNames.add(name);
  const types = `export { ${name} } from "../../../hooks.js";`;
  if (!operation) {
    hook(name, `export { ${source} } from "../../../src/Hash/Hooks/${name}.js";`, types);
    return;
  }
  hook(name, `import { ${operation} } from "${source}";\nimport { useCryptoAction } from "${action}";\n` +
    `export function ${name}() { return useCryptoAction(${operation}); }`, types);
}

function group(path, source, names, declarations = "core") {
  const list = names.split(" ");
  const rsaOaep = path === "rsa-oaep-256";
  entry(path, provider.family(path, list) || `export { ${names.replaceAll(" ", ", ")} } from "${source}";`,
    rsaOaep ? 'import type { generateRsaKeyPair as generate } from "../../core.js";\nimport type { WithoutProfile } from "./contracts.js";\nexport const generateRsaKeyPair: WithoutProfile<typeof generate>;\nexport { rsaOaepEncrypt, rsaOaepDecrypt } from "../../core.js";' :
      `export { ${list.join(", ")} } from "../../${declarations}.js";`);
  for (const name of list) existingHook("use" + upper(name), `../${path}.js`, name);
  if (rsaOaep) return actionHooks(path, list);
  const exports = list.map(name => "use" + upper(name));
  const body = exports.map(name => `export { ${name} } from "./${name}.js";`).join("\n");
  hook(path, body, body);
}
for (const bits of [128, 256]) {
  for (const prefix of ["cshake", "kmac"]) group(prefix + bits, bytes + "sha3-macs.js", prefix + bits);
}
for (const bits of [256, 384, 512]) group("hkdf-sha" + bits, bytes + "kdf.js", "hkdfSha" + bits);
group("pbkdf2", bytes + "kdf.js", "pbkdf2");
group("argon2id", bytes + "argon2.js", "argon2id hashPassword verifyPassword passwordNeedsRehash");
group("secretstream", bytes + "cipher-kernel.js", "createSecretStreamPush createSecretStreamPull");
group("aes-wrap", bytes + "cipher-kernel.js", "aesWrapKey aesUnwrapKey");
group("key-formats", bytes + "key-formats.js", "exportSpki importSpki exportPkcs8 importPkcs8 p256SignatureToDer p256SignatureFromDer");
group("x25519", bytes + "curve25519.js", "x25519 x25519PublicKey generateX25519KeyPair");
group("ed25519", bytes + "curve25519.js", "ed25519PublicKey ed25519Sign ed25519Verify generateEd25519KeyPair");
for (const bits of [256, 384, 521]) {
  const p = "p" + bits;
  group(p, bytes + "pq.js", `generateP${bits}KeyPair ${p}PublicKey ${p}Agree ${p}Sign ${p}Verify`);
}
group("ml-kem768", bytes + "pq.js", "generateMlKem768KeyPair mlKem768Encapsulate mlKem768Decapsulate");
group("ml-dsa65", bytes + "pq.js", "generateMlDsa65KeyPair mlDsa65Sign mlDsa65Verify");
group("slh-dsa-shake128s", bytes + "pq.js", "generateSlhDsaShake128sKeyPair slhDsaShake128sSign slhDsaShake128sVerify");
group("rsa-pss", bytes + "rsa.js", "generateRsaKeyPair rsaPssSign rsaPssVerify");
group("rs256", bytes + "rsa.js", "rs256Verify");
group("rsa-oaep-256", bytes + "rsa.js", "generateRsaKeyPair rsaOaepEncrypt rsaOaepDecrypt");
group("hpke", bytes + "hpke.js", "generateHpkeKeyPair setupHpkeSender setupHpkeRecipient hpkeSeal hpkeOpen");
group("codecs", bytes + "codecs.js", "encodeBytes decodeBytes");
group("random", bytes + "random.js", "randomBytes");

for (const [name, operation, source] of [
  ["useHmacBatch", "default as JSHmacBatch", "../../../src/Hash/JSHmacBatch.js"],
  ["useHmacBytes", "hmacBytes", "../../../src/bytes/hash.js"],
  ["useVerifyHmac", "verifyHmac", "../../../src/bytes/hash.js"],
  ["useDigestStream", "digestStream", "../../../src/bytes/stream.js"],
  ["useCryptoReactHash", "hash", "react-hash/crypto-react"],
  ["useCryptoReactHmac", "hmac", "react-hash/crypto-react"],
]) {
  const local = operation.split(" ").pop();
  hook(name, `import { ${operation} } from "${source}";\nimport { useCryptoAction } from "${action}";\n` +
    `export function ${name}() { return useCryptoAction(${local}); }`, `export { ${name} } from "../../../hooks.js";`);
}

existingHook("useCryptoAction", "useCryptoAction");
for (const [name, operation] of [["useHash", "JSHash"], ["useHmac", "JSHmac"]]) {
  hook(name, `import compute from "../../../src/Hash/${operation}.js";\n` +
    `import { ${name}With } from "../../../src/Hash/Hooks/${name}With.js";\n` +
    `export function ${name}(...args) { return ${name}With(compute, ...args); }`, `export { ${name} } from "../../../hooks.js";`);
}
for (const [name, operation] of [["useDigestBytes", "digestBytes"], ["useXofBytes", "xofBytes"]]) {
  const xof = name === "useXofBytes";
  hook(name, provider.assemble(
    `import { ${operation} } from "../../../src/bytes/${xof ? "xof" : "hash"}.js";`,
    'import { useSelectedBytes } from "../../../src/Hash/Hooks/useSelectedBytes.js";',
    !xof && "const digest = (message, algorithm, length) => digestBytes(message, algorithm, length === undefined ? undefined : { outputLength: length });",
    `export function ${name}(algorithm = "${xof ? "SHAKE256" : "SHA-256"}", message, length${xof ? " = 32" : ""}) {\n` +
    `  return useSelectedBytes(${xof ? operation : "digest"}, algorithm, message, length);\n}`),
    `export { ${name} } from "../../../hooks.js";`);
}
for (const name of ["generateKey", "encrypt", "decrypt", "encryptWasm", "decryptWasm", "prepareAesGcmKey"]) {
  const source = name === "generateKey" ? "react-hash/src/bytes/aead-packet" :
    name.endsWith("Wasm") ? "../../../src/bytes/aead-wasm-operations.js" : "react-hash/aead";
  existingHook("use" + upper(name), source, name);
}

// Bound profiles keep protocol parameters and key-handle ownership identical to the aggregate API.
function bindFirst(path, source, typeModule, profile, operations, overrides = {}) {
  const js = [path.startsWith("hpke-") ? provider.hpke(profile) : `import * as api from "${source}";`];
  const types = [`import type * as api from "../../${typeModule}.js";`, digestTypes.trim(),
    'import type { WithoutProfile } from "./contracts.js";'];
  for (const name of operations) {
    js.push(`export const ${name} = (...args) => api.${name}(${JSON.stringify(profile)}, ...args);`);
    types.push(`export const ${name}: ${overrides[name] || "WithoutProfile<typeof api." + name + ">"};`);
  }
  entry(path, typeModule === "aead" ? provider.aead(path, profile) : js.join("\n"), types.join("\n"));
  actionHooks(path, operations);
}
for (const [path, profile] of [
  ["aes128-gcm", "AES-128-GCM"], ["aes256-gcm", "AES-256-GCM"],
  ["chacha20-poly1305", "ChaCha20-Poly1305"], ["xchacha20-poly1305", "XChaCha20-Poly1305"],
]) {
  const operations = ["generateKey", "encrypt", "decrypt"];
  if (path.startsWith("aes")) operations.push("prepareAesGcmKey");
  const key = profile === "ChaCha20-Poly1305" ? "api.ChaCha20Sender" : "Uint8Array";
  bindFirst(path, "react-hash/aead", "aead", profile, operations, {
    generateKey: `() => ${key}`,
    encrypt: `(key: ${key === "Uint8Array" ? "ByteInput" : key}, plaintext: ByteInput, aad?: ByteInput) => Promise<Uint8Array>`,
  });
}
for (const profile of ["AES-KW", "AES-KWP"]) {
  bindFirst(profile.toLowerCase(), "./aes-wrap.js", "core", profile, ["aesWrapKey", "aesUnwrapKey"]);
}
for (const suite of provider.suites) {
  bindFirst("hpke-" + suite.toLowerCase(), bytes + "hpke.js", "core", suite,
    ["generateHpkeKeyPair", "setupHpkeSender", "setupHpkeRecipient", "hpkeSeal", "hpkeOpen"]);
}
for (const bits of [256, 384, 512]) {
  const path = "pbkdf2-sha" + bits;
  const mac = "hmacSha" + bits;
  entry(path, provider.assemble(provider.impl("kdf-functions", "derivePbkdf2"),
    bits === 256 ? provider.kernel("sha256-prf") : `import { ${mac} } from "./hmac-sha${bits}.js";`,
    `export const pbkdf2 = (password, salt, options) => derivePbkdf2(${bits === 256 ? "create" : "undefined"}, password, salt, { ...options, prf: "HMAC-SHA${bits}" }${bits === 256 ? "" : ", () => " + mac});`),
    digestTypes + "export function pbkdf2(password: ByteInput, salt: ByteInput, options: { iterations: number; length: number }): Promise<Uint8Array>;");
  actionHooks(path, ["pbkdf2"]);
  const profile = "PS" + bits;
  entry(profile.toLowerCase(), `import * as api from "./rsa-pss.js";\n` +
    `export const generateRsaKeyPair = bits => api.generateRsaKeyPair("${profile}", bits);\n` +
    `export const rsaPssSign = (key, message) => api.rsaPssSign(key, message, "${profile}");\n` +
    `export const rsaPssVerify = (key, message, signature) => api.rsaPssVerify(key, message, signature, "${profile}");`,
    digestTypes + 'import type * as api from "../../core.js";\n' +
    'import type { WithoutProfile } from "./contracts.js";\n' +
    "export const generateRsaKeyPair: WithoutProfile<typeof api.generateRsaKeyPair>;\n" +
    "export function rsaPssSign(key: api.RsaPrivateKey, message: ByteInput): Promise<Uint8Array>;\n" +
    "export function rsaPssVerify(key: api.RsaPublicKey, message: ByteInput, signature: ByteInput): Promise<boolean>;");
  actionHooks(profile.toLowerCase(), ["generateRsaKeyPair", "rsaPssSign", "rsaPssVerify"]);
}

function generate(dir) {
  mkdirSync(join(dir, "hooks"), { recursive: true });
  for (const [prefix, catalog] of [["", entries], ["hooks/", hooks]]) {
    for (const [path, { js, types }] of catalog) {
      writeFileSync(join(dir, prefix + path + ".js"), js + "\n");
      writeFileSync(join(dir, prefix + path + ".d.ts"), types + "\n");
    }
  }
  writeFileSync(join(dir, "contracts.d.ts"), digestTypes +
    "export type WithoutProfile<F> = F extends (profile: any, ...args: infer A) => infer R ? (...args: A) => R : never;\n" +
    "export type DigestState = [digest: Uint8Array | undefined, setMessage: (value: ByteInput | undefined | ((previous: ByteInput | undefined) => ByteInput | undefined)) => void];\n" +
    "export type NarrowAction<F extends (...args: any[]) => unknown> = [run: (...args: Parameters<F>) => Promise<Awaited<ReturnType<F>>>, pending: boolean, error: unknown];\n");
}

module.exports = { entries, hooks, generate };
