const { build, transform } = require("esbuild");
const { mkdirSync, rmSync, writeFileSync } = require("node:fs");
const { dirname, resolve } = require("node:path");
const { entries, hooks } = require("./algorithm-entries.cjs");

// Share code between the Node entry points, then emit CommonJS so both Node
// module loaders can consume the same instances (including AEAD sender handles).
module.exports = async function buildAlgorithmNode(plugins) {
  const directory = resolve(__dirname, "../dist/entries-node");
  const paths = [...entries.keys(), ...[...hooks.keys()].map(name => "hooks/" + name)];
  const { outputFiles } = await build({
    entryPoints: paths.map(name => "dist/entries/" + name + ".js"),
    outbase: "dist/entries", outdir: directory, chunkNames: "shared/[name]-[hash]",
    outExtension: { ".js": ".cjs" },
    bundle: true, splitting: true, format: "esm", platform: "node", target: "es2020",
    alias: { "react-hash/core.js": "react-hash/core" },
    external: ["react", "react-hash/*"], plugins, write: false,
  });
  // Drop obsolete hashed chunks when rebuilding this generated directory.
  rmSync(directory, { recursive: true, force: true });
  for (const file of outputFiles) {
    const { code } = await transform(file.text, { format: "cjs", platform: "node", target: "es2020" });
    mkdirSync(dirname(file.path), { recursive: true });
    writeFileSync(file.path, code);
  }
};
