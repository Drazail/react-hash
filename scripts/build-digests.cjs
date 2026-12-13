// Run with Zig 0.14.1 and Binaryen 123. Only the generated modules ship.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");

const [zig, wasm2js] = process.argv.slice(2);
if (!zig || !wasm2js) throw Error("Expected paths to zig and the Binaryen npm wasm2js CLI");
const dir = path.resolve(__dirname, "../src/wasm");
const tmp = fs.mkdtempSync(path.join(tmpdir(), "react-hash-digests-"));
function compile(name, factory, exports, variant, profile) {
  const wasm = path.join(tmp, name + ".wasm");
  const source = path.join(tmp, name + ".mjs");
  const flags = [
    "cc",
    "--target=wasm32-freestanding",
    "-O3",
    "-nostdlib",
    "-fno-builtin",
    "-mno-bulk-memory",
    "-Wl,-z,stack-size=" +
      (name === "pq" ? 131072 : name === "cipher" ? 8192 : 65536) +
      ",--no-entry,--export-memory,--strip-all," +
      exports.map((fn) => "--export=" + fn).join(","),
    ...(profile ? ["-DDIGEST_PROFILE=" + profile] : []),
    path.join(dir, name + ".c"),
  ];
  execFileSync(zig, [...flags, "-o", wasm], { stdio: "inherit" });
  let portable = wasm;
  if (name === "digests" || name === "pq") {
    portable = path.join(tmp, "portable-" + name + ".wasm");
    execFileSync(zig, [...flags, "-DPORTABLE_JS", "-mno-nontrapping-fptoint", "-o", portable], { stdio: "inherit" });
  }
  execFileSync(process.execPath, [wasm2js, portable, "-O3", "-o", source], { stdio: "inherit" });
  let js = fs.readFileSync(source, "utf8");
  const usesPermutation = name === "pq";
  const envImport = "import * as env from 'env';";
  if (usesPermutation) {
    if (!js.includes(envImport) || !js.includes("env.permuteLanes")) throw Error("Missing JS permutation");
    js = js.replace(envImport, "");
  }
  const marker = js.indexOf("var retasmFunc = asmFunc(");
  if (marker < 0 || /^import /m.test(js)) throw Error("Unexpected compiler output");
  const instantiate = usesPermutation
    ? `
let module;
let buffer;
const views = new Map();
function lanes(address) {
  let view = views.get(address);
  if (!view) {
    view = new Int32Array(buffer, address, 50);
    views.set(address, view);
  }
  return view;
}
function permuteLanes(state, scratch) {
  if (buffer !== module.memory.buffer) { views.clear(); buffer = module.memory.buffer; }
  permute(lanes(state), lanes(scratch));
}
module = asmFunc({env:{permuteLanes}});
return module;`
    : "return asmFunc({});";
  const compiled =
    "// Generated from " +
    name +
    ".c with scripts/build-digests.cjs.\n" +
    (usesPermutation ? 'import { permuteRaw as permute } from "../Hash/keccak-lanes.js";\n' : "") +
    "export function " +
    factory +
    "() {\n" +
    js.slice(0, marker) +
    "\n" +
    instantiate +
    "\n}\n";
  if (name === "pq" && (!variant || variant === "ml-kem768")) {
    const wat = path.join(tmp, "pq.wat");
    const disassembler = path.join(path.dirname(wasm2js), "wasm-dis");
    execFileSync(process.execPath, [disassembler, wasm, "-o", wat], { stdio: "inherit" });
    require("./check-mlkem-build.cjs")(fs.readFileSync(wat, "utf8"), compiled);
  }
  if (variant) {
    fs.writeFileSync(path.join(dir, variant + ".generated.js"), compiled);
    return;
  }
  fs.writeFileSync(path.join(dir, name + ".generated.js"), compiled);
  fs.copyFileSync(wasm, path.join(dir, name + ".wasm"));
}
function buildEntries() {
  const digest = ["begin", "update", "finish", "read_output", "clear_ctx"];
  const arena = ["pq_io", "pq_reserve", "pq_stack_low", "pq_stack_high"];
  for (const [n, name] of ["ripemd160", "blake2s", "blake2b", "blake3"].entries()) {
    compile("digests", "create", digest, name, n + 1);
  }
  compile("digests", "create", [...digest, "seed_prf", "fold_prf", "clear_prf"], "sha256-prf", 8);
  compile("digests", "create", [...digest, "argon_base", "argon_reserve", "argon_segment"], "argon2id", 3);
  compile("digests", "create", ["curve_io", "x25519_op"], "x25519");
  compile("digests", "create", ["curve_io", "ed_base", "ed_reduce", "ed_response", "ed_check"], "ed25519");
  for (const [name, prefix, ops] of [
    ["ml-kem768", "kem", ["keygen", "encap", "decap"]],
    ["ml-dsa65", "dsa", ["keygen", "sign", "verify"]],
    ["slh-dsa-shake128s", "slh", ["keygen", "sign", "verify"]],
  ]) compile("pq", "create", [...arena, ...ops.map(op => prefix + "_" + op)], name);
  compile("publickey", "create", [...arena, "p256_public", "p256_agree", "p256_sign_hash", "p256_verify_hash"], "prime-curve");
  compile("publickey", "create", [...arena, "ec_validate_key"], "key-validation");
  compile("publickey", "create", [...arena, "rsa_op"], "rs256");
  compile("publickey", "create", [...arena, "rsa_sieve", "rsa_witness", "rsa_finish_key", "rsa_op"], "rsa");
  compile("cipher", "create", [...arena, "aes_wrap"], "aes-wrap");
  compile("cipher", "create", [...arena, "stream_init", "ch_transform"], "secretstream");
  compile("cipher", "create", [...arena, "aes128_gcm"], "aes128-gcm");
  compile("cipher", "create", [...arena, "aes_gcm"], "aes256-gcm");
}
function buildAggregate() {
  compile("digests", "createDigestModule", [
    "begin",
    "update",
    "finish",
    "read_output",
    "clear_ctx",
    "seed_prf",
    "fold_prf",
    "clear_prf",
    "argon_base",
    "argon_reserve",
    "argon_segment",
    "curve_io",
    "x25519_op",
    "ed_base",
    "ed_reduce",
    "ed_response",
    "ed_check",
  ]);
  const arena = ["pq_io", "pq_reserve", "pq_stack_low", "pq_stack_high"];
  compile("pq", "createPqModule", [
    ...arena,
    "kem_keygen",
    "kem_encap",
    "kem_decap",
    "dsa_keygen",
    "dsa_sign",
    "dsa_verify",
    "slh_keygen",
    "slh_sign",
    "slh_verify",
  ]);
  compile("cipher", "createCipherModule", [...arena, "stream_init", "ch_transform", "aes_gcm", "aes128_gcm", "aes_wrap"]);
  compile("publickey", "createPublicKeyModule", [
    ...arena,
    "ec_validate_key",
    "p256_public",
    "p256_agree",
    "p256_sign_hash",
    "p256_verify_hash",
    "rsa_sieve",
    "rsa_witness",
    "rsa_finish_key",
    "rsa_op",
  ]);
}
try {
  if (!process.argv.includes("--entries-only")) buildAggregate();
  buildEntries();
} finally {
  for (const name of fs.readdirSync(tmp)) fs.unlinkSync(path.join(tmp, name));
  fs.rmdirSync(tmp);
}
