// Usage: node scripts/test-metro-entries.cjs <installed consumer> <Metro tooling project>
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createRequire } = require("node:module");

function sourcesOf(map) {
  return map.sources ?? map.sections.flatMap(section => sourcesOf(section.map));
}

async function run(consumer, tooling) {
  const load = createRequire(path.join(tooling, "package.json"));
  const metro = load("metro");
  const config = await load("metro-config").getDefaultConfig(consumer);
  config.maxWorkers = 2;
  config.watchFolders = [consumer, tooling];
  config.resolver.nodeModulesPaths = [path.join(consumer, "node_modules"), path.join(tooling, "node_modules")];
  config.transformer.getTransformOptions = async () => ({ transform: { experimentalImportSupport: true, inlineRequires: false } });
  const fixture = fs.mkdtempSync(path.join(consumer, "metro-entries-"));
  try {
    for (const [platform, name, symbol] of [["android", "sha256", "sha256"], ["ios", "hooks/sha256", "useSha256"]]) {
      const entry = path.join(fixture, "entry.js");
      fs.writeFileSync(entry, `import { ${symbol} } from "react-hash/${name}";\nglobalThis.selected = ${symbol};\n`);
      const { map } = await metro.runBuild(config, { entry, platform, dev: false, minify: true, sourceMap: true, sourceMapUrl: "index.map" });
      const paths = sourcesOf(JSON.parse(map)).map(file => file.replaceAll("\\", "/"));
      const sources = paths.filter(file => file.includes("/react-hash/"));
      assert.ok(sources.some(file => file.endsWith("/rounds/sha256.js")), name);
      assert.ok(!sources.some(file => /\/(?:wasm|entries-node)\/|\/(?:JSHash|sha1|sha3|md5|sha512)\.js$/.test(file)), name);
      assert.equal(paths.some(file => file.includes("/node_modules/react/")), name.startsWith("hooks/"));
      console.log(`${platform}: ${name}, ${sources.length} package modules`);
    }
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
}
if (process.argv.length !== 4) throw Error("Expected installed consumer and Metro tooling project paths");
run(path.resolve(process.argv[2]), path.resolve(process.argv[3])).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
