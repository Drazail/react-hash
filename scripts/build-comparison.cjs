// node scripts/build-comparison.cjs CANDIDATE_PACKAGE BASELINE_PACKAGE REFERENCE_NODE_MODULES OUTPUT_JS
// Install @noble/hashes@2.5.0 and @noble/ciphers@2.5.0 only in the external reference fixture.
const { buildSync } = require("esbuild");
const { join, resolve } = require("node:path");

// node scripts/build-comparison.cjs --sha3 PACKED_PACKAGE REFERENCE_NODE_MODULES OUTPUT_JS
// External fixtures: @noble/hashes@2.5.0 and hash-wasm@4.12.0.
const suites = new Map([
  ["--sha3", "compare-sha3.mjs"],
  ["--inventory", "compare-inventory.mjs"],
  ["--inventory-hermes", "compare-inventory-hermes.mjs"],
]);
if (suites.has(process.argv[2])) {
  if (process.argv.length !== 6) throw new Error("Expected a packed package, reference node_modules and output path");
  const [candidate, reference, outfile] = process.argv.slice(3).map(p => resolve(p));
  buildSync({
    entryPoints: [join(__dirname, suites.get(process.argv[2]))],
    alias: {
      "react-hash/core": join(candidate, "core.js"),
      "react-hash/core/wasm": join(candidate, "dist/core-wasm.mjs"),
      "react-hash/dist/wasm-backend.mjs": join(candidate, "dist/wasm-backend.mjs"),
    },
    nodePaths: [reference],
    bundle: true, minify: process.argv[2] === "--sha3", platform: "browser", format: "iife", target: "es2020", outfile,
  });
  return;
}

if (process.argv.length !== 6) throw new Error("Expected candidate, baseline, reference node_modules and output paths");
const [candidate, baseline, reference, outfile] = process.argv.slice(2).map(p => resolve(p));
buildSync({
  entryPoints: [join(__dirname, "compare-portable.mjs")],
  alias: {
    "react-hash/core": join(candidate, "core.js"),
    "react-hash/core/wasm": join(candidate, "dist/core-wasm.mjs"),
    "react-hash/aead": join(candidate, "src/bytes/aead.js"),
    "baseline-core": join(baseline, "core.js"),
    "baseline-aead": join(baseline, "src/bytes/aead.js"),
  },
  nodePaths: [reference],
  bundle: true, minify: true, platform: "browser", format: "iife", target: "es2020", outfile,
});
