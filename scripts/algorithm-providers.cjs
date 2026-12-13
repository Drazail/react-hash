// Assemble fixed-profile entry modules from the same factories as the aggregate API.
const kernel = (name, as = "create") => `import { create as ${as} } from "../../src/wasm/${name}.generated.js";`;
const impl = (file, names) => `import { ${names} } from "../../src/bytes/${file}.js";`;
const assemble = (...lines) => lines.filter(Boolean).join("\n");
const operations = names => `export const { ${names.join(", ")} } = `;

const suites = ["X25519-HKDF-SHA256-AES-128-GCM", "P-256-HKDF-SHA256-AES-128-GCM",
  "X25519-HKDF-SHA256-ChaCha20Poly1305", "MLKEM768-X25519-HKDF-SHA256-ChaCha20Poly1305-draft05"];

function family(path, names) {
  const bind = operations(names);
  if (path === "hpke") {
    return assemble(...suites.map((suite, i) => `import * as suite${i} from "./hpke-${suite.toLowerCase()}.js";`),
      `const suites = new Map([${suites.map((s, i) => `[${JSON.stringify(s)}, suite${i}]`).join(", ")}]);`,
      'function select(name) { const api = suites.get(name); if (!api) throw new RangeError("Unknown HPKE suite"); return api; }',
      ...names.map(name => `export async function ${name}(suite, ...args) { return select(suite).${name}(...args); }`));
  }
  if (["ml-kem768", "ml-dsa65", "slh-dsa-shake128s"].includes(path)) {
    const [file, fn] = path === "ml-kem768" ? ["ml-kem", "kemFunctions"] :
      ["pq-signatures", path === "ml-dsa65" ? "mlDsaFunctions" : "slhDsaFunctions"];
    return assemble(kernel(path), impl("publickey-io", "createRunner"), impl(file, fn), `${bind}${fn}(createRunner(create));`);
  }
  if (["p256", "p384", "p521"].includes(path)) {
    const hash = { p256: "sha256", p384: "sha384", p521: "sha512" }[path];
    return assemble(kernel("prime-curve"), impl("publickey-io", "createRunner"), impl("prime-curves", path + "Functions"),
      `import { ${hash} } from "./${hash}.js";`, `${bind}${path}Functions(createRunner(create), ${hash});`);
  }
  if (path === "x25519" || path === "ed25519") {
    const ed = path === "ed25519";
    return assemble(kernel(path), impl("curve25519-factory", "curveFunctions"), ed && impl("sha512-parts", "sha512Parts"),
      `${bind}curveFunctions(create${ed ? ", sha512Parts" : ""});`);
  }
  if (["rsa-pss", "rs256", "rsa-oaep-256"].includes(path)) {
    if (path === "rsa-oaep-256") {
      return assemble(kernel("rsa"), impl("rsa-factory", "rsaFunctions"), "const api = rsaFunctions(create);",
        'export const generateRsaKeyPair = bits => api.generateRsaKeyPair("RSA-OAEP-256", bits);',
        "export const { rsaOaepEncrypt, rsaOaepDecrypt } = api;");
    }
    return assemble(kernel(path === "rs256" ? path : "rsa"), impl("rsa-factory", "rsaFunctions"), `${bind}rsaFunctions(create);`);
  }
  if (path === "aes-wrap" || path === "secretstream") {
    const factory = path === "aes-wrap" ? "wrapFunctions" : "streamFunctions";
    return assemble(kernel(path), impl("cipher-factory", factory), `${bind}${factory}(create);`);
  }
  if (path === "argon2id") {
    return assemble(kernel(path), impl("argon2-functions", "deriveArgon, createRecord, verifyRecord"),
      'export { passwordNeedsRehash } from "../../src/bytes/argon2-functions.js";',
      "export const argon2id = (...args) => deriveArgon(create, ...args);",
      "export const hashPassword = (...args) => createRecord(create, ...args);",
      "export const verifyPassword = (...args) => verifyRecord(create, ...args);");
  }
  if (path === "hkdf-sha256" || path === "pbkdf2") {
    const derive = path === "pbkdf2" ? "derivePbkdf2" : "deriveHkdf";
    return assemble(kernel("sha256-prf"), impl("kdf-functions", derive), path === "pbkdf2" && impl("wide-mac", "portableMac"),
      path === "pbkdf2" ? "export const pbkdf2 = (password, salt, options) => derivePbkdf2(create, password, salt, options, portableMac);" :
        `export const ${names[0]} = (...args) => ${derive}(create, ...args);`);
  }
  if (path.startsWith("hkdf-sha")) {
    const bits = path.slice(-3), mac = "hmacSha" + bits;
    return assemble(`import { ${mac} } from "./hmac-sha${bits}.js";`, impl("kdf-functions", "wideHkdf"),
      `export const hkdfSha${bits} = (...args) => wideHkdf(() => ${mac}, ${Number(bits) / 8}, ...args);`);
  }
}

function aead(path, profile) {
  const aes = path.startsWith("aes");
  return assemble('import { generateKey as generate, encryptWith, decryptWith } from "react-hash/src/bytes/aead-packet";',
    aes && kernel(path), aes && impl("cipher-factory", "cipherAead"),
    aes ? impl("aes-gcm", "aesTransform, prepareWith") : impl("chacha-transform", "chachaTransform as transform"),
    aes && "const fallback = (...args) => cipherAead(create(), ...args);",
    aes && "const transform = (...args) => aesTransform(fallback, ...args);",
    `const profile = "${profile}";`,
    "export const generateKey = () => generate(profile);",
    "export const encrypt = (...args) => encryptWith(transform, profile, ...args);",
    "export const decrypt = (...args) => decryptWith(transform, profile, ...args);",
    aes && "export const prepareAesGcmKey = key => prepareWith(transform, profile, key);");
}

function hpke(suite) {
  const hybrid = suite.startsWith("MLKEM"), prime = suite.startsWith("P-256"), aes = suite.endsWith("GCM");
  return assemble(kernel("sha256-prf", "prf"), impl("hpke-operations", "hpkeOperations"),
    !prime && 'import * as curves from "./x25519.js";',
    prime && 'import * as kem from "./p256.js";',
    hybrid && kernel("ml-kem768", "createKem"), hybrid && impl("publickey-io", "createRunner"), hybrid && impl("ml-kem", "kemFunctions"),
    hybrid && "const kem = kemFunctions(createRunner(createKem));",
    hybrid && 'import { sha3_256 } from "./sha3-256.js";', hybrid && 'import { shake256 } from "./shake256.js";',
    hybrid && 'const sponge = (name, input, length) => name === "SHAKE256" ? shake256(input, length) : sha3_256(input);',
    aes && kernel("aes128-gcm", "createCipher"), aes ? impl("cipher-factory", "cipherAead") : impl("chacha", "chachaAead"),
    aes ? "const cipher = (...args) => cipherAead(createCipher(), ...args);" :
      "const cipher = (op, profile, ...args) => chachaAead(op, ...args);",
    `const api = hpkeOperations(prf, ${prime ? "undefined" : "curves"}, ${prime || hybrid ? "kem" : "undefined"}, cipher${hybrid ? ", sponge" : ""});`);
}

module.exports = { kernel, impl, assemble, family, aead, hpke, suites };
