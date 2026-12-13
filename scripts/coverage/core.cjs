const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { execFileSync } = require("node:child_process");
const { createInstrumenter } = require("istanbul-lib-instrument");
const { createFileCoverage, createCoverageSummary } = require("istanbul-lib-coverage");
const report = require("./report.cjs");

const root = path.resolve(__dirname, "../..");
const floors = {
  authored: { lines: 95, functions: 95, branches: 84 },
  entries: { lines: 100, functions: 100, branches: 100 },
  kernels: { lines: 89, functions: 91, branches: 75 },
  rounds: { lines: 100, functions: 100 },
  aes256Fallback: { lines: 95, functions: 100 },
};

function jsFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = dir + "/" + entry.name;
    return entry.isDirectory() ? jsFiles(file) : file.endsWith(".js") ? [file] : [];
  });
}

async function measure(work) {
  // Instrument before bundling so Node, browser and Jest copies share statement IDs.
  for (const dir of ["src", "scripts", "__tests__"]) {
    fs.cpSync(path.join(root, dir), path.join(work, dir), { recursive: true });
  }
  for (const name of fs.readdirSync(root).filter(n => n === "package.json" || n.endsWith(".js") || n.endsWith(".d.ts"))) {
    fs.copyFileSync(path.join(root, name), path.join(work, name));
  }
  fs.symlinkSync(path.join(root, "node_modules"), path.join(work, "node_modules"), "junction");
  process.chdir(work);
  const maps = new Map();
  function instrument(names, group) {
    for (const name of names) {
      const tool = createInstrumenter({ esModules: true, coverageGlobalScope: "globalThis", coverageGlobalScopeFunc: false });
      const code = tool.instrumentSync(fs.readFileSync(name, "utf8"), name);
      maps.set(name, { group, data: tool.lastFileCoverage() });
      fs.writeFileSync(name, code);
    }
  }
  const source = jsFiles("src").filter(name => !name.includes("/Hooks/"));
  instrument(["core.js", "Constants.js", "scripts/wasm-entry.js", "scripts/wasm-backend.js",
    ...source.filter(name => !name.endsWith(".generated.js"))], "authored");
  instrument(source.filter(name => name.endsWith(".generated.js")), "kernels");
  await require(path.join(work, "scripts/build.cjs"))(() => {
    instrument(jsFiles("dist/entries").filter(name => !name.includes("/hooks/")), "entries");
    instrument([...jsFiles("dist/rounds"), "dist/keccak-permutation.js", "dist/cipher-rounds.js"], "rounds");
  });

  const hits = path.join(work, "hits");
  fs.mkdirSync(hits);
  const preload = path.join(__dirname, "capture.cjs").replaceAll("\\", "/");
  const env = { ...process.env, REACT_HASH_HITS: hits,
    NODE_OPTIONS: [process.env.NODE_OPTIONS, `--require "${preload}"`].filter(Boolean).join(" ") };
  function node(args) { execFileSync(process.execPath, args, { env, stdio: "inherit" }); }
  node(["scripts/crypto-peers.cjs"]);
  node([process.env.npm_execpath, "run", "test:node"]);
  node([require.resolve("jest/bin/jest"), "--runInBand", "--env", path.join(__dirname, "environment.cjs")]);

  for (const file of fs.readdirSync(hits)) {
    const records = JSON.parse(fs.readFileSync(path.join(hits, file)));
    for (const [name, record] of Object.entries(records)) {
      const { data } = maps.get(name);
      for (const kind of ["s", "f"]) {
        for (const [id, count] of Object.entries(record[kind])) data[kind][id] += count;
      }
      for (const [id, arms] of Object.entries(record.b)) {
        arms.forEach((count, arm) => { data.b[id][arm] += count; });
      }
    }
  }
  const groups = Object.fromEntries(Object.keys(floors).map(name => [name, createCoverageSummary()]));
  const files = {};
  for (const [name, { group, data }] of maps) {
    const summary = createFileCoverage(data).toSummary();
    groups[group].merge(summary);
    if (name === "src/wasm/aes256-gcm.generated.js") groups.aes256Fallback.merge(summary);
    files[name] = summary.data;
  }
  const totals = Object.fromEntries(Object.entries(groups).map(([name, summary]) => [name, summary.data]));
  report(path.join(root, "coverage"), "core", totals, files, floors);
}

if (process.argv[2] === "--worker") {
  measure(process.cwd()).catch(error => { console.error(error); process.exitCode = 1; });
} else {
  const work = fs.mkdtempSync(path.join(tmpdir(), "react-hash-coverage-"));
  try {
    // Let the process that loads the native bundler exit before removing its files on Windows.
    execFileSync(process.execPath, [__filename, "--worker"], { cwd: work, stdio: "inherit" });
  } finally {
    const modules = path.join(work, "node_modules");
    if (fs.existsSync(modules)) fs.unlinkSync(modules);
    fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
