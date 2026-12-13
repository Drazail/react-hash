const { mkdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { build } = require("esbuild");

const portableFamilies = ["digests", "pq", "cipher", "publickey"];
const lazyKernels = {
  name: "lazy-portable-kernels",
  setup(builder) {
    builder.onResolve({ filter: /\/(digests|pq|cipher|publickey)\.generated\.js$/ }, (args) => {
      if (args.kind !== "dynamic-import") return;
      const family = args.path.split("/").pop().split(".")[0];
      return { path: "./portable-" + family + ".mjs", external: true };
    });
  },
};

async function buildWasmEntry() {
  const bytes = readFileSync(join(__dirname, "../src/wasm/hash.wasm"));
  for (const family of ["pq", "cipher", "publickey"]) {
    const binary = readFileSync(join(__dirname, "../src/wasm/" + family + ".wasm"));
    const chunk =
      "let code;\nexport async function create() {\n" +
      "  if (!code) code = WebAssembly.compile(new Uint8Array(" +
      JSON.stringify(Array.from(binary)) +
      "));\n" +
      "  return new WebAssembly.Instance(await code).exports;\n}\n";
    writeFileSync(join(__dirname, "../dist/wasm-" + family + ".mjs"), chunk);
  }
  await build({
    entryPoints: ["scripts/wasm-backend.js"],
    bundle: true,
    define: {
      HASH_WASM_BYTES: JSON.stringify(Array.from(bytes)),
      EXTRA_DIGEST_BYTES: JSON.stringify(
        Array.from(readFileSync(join(__dirname, "../src/wasm/digests.wasm"))),
      ),
    },
    external: ["./wasm-pq.mjs", "./wasm-publickey.mjs", "./wasm-cipher.mjs"],
    format: "esm",
    outfile: "dist/wasm-backend.mjs",
  });
  for (const [format, extension] of [
    ["esm", "mjs"],
    ["cjs", "cjs"],
  ]) {
    await build({
      entryPoints: ["scripts/wasm-entry.js"],
      bundle: true,
      platform: "neutral",
      format,
      target: "es2020",
      external: ["react-hash/core", "./wasm-backend.mjs"],
      plugins: [lazyKernels],
      outfile: "dist/core-wasm." + extension,
    });
  }
}

async function buildPackage() {
  mkdirSync("dist", { recursive: true });
  writeFileSync("dist/cipher-rounds.js", require("./generate-cipher-rounds.cjs")());
  writeFileSync("dist/hash-rounds.js", require("./generate-hash-rounds.cjs")());
  writeFileSync("dist/keccak-permutation.js", require("./generate-keccak.cjs")());
  await build({
    entryPoints: Object.fromEntries(
      portableFamilies.map((name) => ["portable-" + name, "src/wasm/" + name + ".generated.js"]),
    ),
    bundle: true,
    format: "esm",
    outdir: "dist",
    outExtension: { ".js": ".mjs" },
  });
  // Clear generated backends from earlier checkouts before packaging.
  for (const name of ["optimized-hashes.js", "byte-codecs.js", "chacha-backend.js"]) {
    rmSync(join(__dirname, "../dist", name), { force: true });
  }
  await build({
    entryPoints: {
      core: "core.js",
      aead: "src/bytes/aead.js",
      "aead-wasm": "src/bytes/aead-wasm.js",
      "crypto-react": "src/bytes/crypto-react.js",
    },
    external: ["react-hash/dist/wasm-backend.mjs", "react-hash/aead"],
    bundle: true,
    platform: "node",
    format: "cjs",
    outdir: "dist",
    outExtension: { ".js": ".cjs" },
    plugins: [
      lazyKernels,
      {
        name: "node-byte-provider",
        setup(build) {
          build.onResolve({ filter: /\/host\.js$/ }, (args) => ({
            path: join(args.resolveDir, args.path.replace(/host\.js$/, "host.node.js")),
          }));
          const directory = join(__dirname, "../src/bytes");
          build.onResolve({ filter: /^\.\/platform\.js$/ }, (args) =>
            args.resolveDir === directory ? { path: join(directory, "platform.node.js") } : undefined,
          );
        },
      },
    ],
  });
  await buildWasmEntry();
}

buildPackage().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
