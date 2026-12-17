const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { buildSync } = require("esbuild");

test("the release manifest omits the deprecated field", () => {
  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(Object.hasOwn(manifest, "deprecated"), false);
});

test("public entries resolve exclusively to this project, host APIs and optional React", () => {
  for (const platform of ["browser", "node"]) {
    const { metafile } = buildSync({
      stdin: {
        contents: ['react-hash', 'react-hash/core', 'react-hash/core/wasm', 'react-hash/hooks/wasm', 'react-hash/aead', 'react-hash/aead/wasm', 'react-hash/crypto-react']
          .map((name, index) => `export * as api${index} from "${name}";`)
          .join("\n"),
        resolveDir: process.cwd(),
      },
      bundle: true, write: false, metafile: true, platform,
      external: ["react"],
    });
    for (const [file, info] of Object.entries(metafile.inputs)) {
      assert.doesNotMatch(file, /(?:^|[\\/])node_modules[\\/]/);
      for (const dep of info.imports.filter(dep => dep.external)) {
        assert.ok(dep.path === "react" || (platform === "node" && dep.path === "node:crypto"), dep.path);
      }
    }
  }
  for (const name of ["hash","digests","pq","publickey","cipher"]) {
    const wasm = new WebAssembly.Module(readFileSync("src/wasm/" + name + ".wasm"));
    assert.deepEqual(WebAssembly.Module.imports(wasm), []);
  }
});
