// Run with an isolated crypto-react checkout and its pinned crypto-js dependency.
const { buildSync } = require("esbuild");
const { mkdtempSync, readFileSync, writeFileSync, unlinkSync, rmdirSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, resolve } = require("node:path");

async function capture(checkout) {
  const temp = mkdtempSync(join(tmpdir(), "crypto-react-fixture-"));
  const bundle = join(temp, "legacy.cjs");
  let legacy;
  try {
    buildSync({
      stdin: {
        contents: [
          'export {default as hash} from "./src/hash/hash";',
          'export {default as hmac} from "./src/hmac/hmac";',
          'export {default as hashes} from "./src/hash/Algorithms";',
          'export {default as macs} from "./src/hmac/Algorithms";',
          'export {default as encoders} from "./src/Encoders/Encoders";',
        ].join("\n"),
        resolveDir: checkout,
      },
      bundle: true, platform: "node", format: "cjs", outfile: bundle,
    });
    legacy = require(bundle);
  } finally {
    if (require("node:fs").existsSync(bundle)) unlinkSync(bundle);
    rmdirSync(temp);
  }
  const inputs = [
    { message: "", key: "" },
    { message: "café 🌍\u0000", key: "key" },
    { message: "abc", key: "long key".repeat(24) },
    { message: "\ud800", key: "key" },
    { message: "abc", key: "\udfff" },
  ];
  async function result(fn) {
    try { return { value: await fn() }; }
    catch (error) { return { error: error.name, message: error.message }; }
  }
  const records = [];
  for (const { message, key } of inputs) {
    const hashes = {};
    const macs = {};
    for (const [name, algorithm] of Object.entries(legacy.hashes)) {
      hashes[name] = await result(() => legacy.hash(message, algorithm));
    }
    for (const [name, algorithm] of Object.entries(legacy.macs)) {
      macs[name] = await result(() => legacy.hmac(message, key, algorithm));
    }
    records.push({ message, key, hashes, macs });
  }
  const encoders = {};
  for (const [name, encoder] of Object.entries(legacy.encoders)) {
    encoders[name] = {
      hash: await result(() => legacy.hash("abc", legacy.hashes.SHA256, encoder)),
      hmac: await result(() => legacy.hmac("abc", "key", legacy.macs.HmacSHA256, encoder)),
    };
  }
  const version = path => JSON.parse(readFileSync(path, "utf8")).version;
  return { cryptoReact: version(join(checkout, "package.json")),
    cryptoJS: version(require.resolve("crypto-js/package.json", { paths: [checkout] })),
    records, encoders };
}

capture(resolve(process.argv[2])).then(data => {
  writeFileSync(process.argv[3], JSON.stringify(data, null, 2) + "\n");
}).catch(error => { console.error(error); process.exitCode = 1; });
