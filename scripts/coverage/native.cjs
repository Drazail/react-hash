const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require("node:os");
const { execFileSync } = require("node:child_process");
const report = require("./report.cjs");

const root = path.resolve(__dirname, "../..");
const harness = path.join(root, "scripts/test-native-kernels.c");
const files = new Map();

function readCounts(folder, file) {
  let current;
  for (const row of fs.readFileSync(path.join(folder, file), "utf8").split(/\r?\n/)) {
    if (row.startsWith("file:")) {
      const name = path.relative(root, path.resolve(folder, row.slice(5))).split(path.sep).join("/");
      current = null;
      if (name.startsWith("src/wasm/")) {
        if (!files.has(name)) files.set(name, { lines: new Map(), functions: new Map() });
        current = files.get(name);
      }
    } else if (current && row.startsWith("function:")) {
      const [line, count, name] = row.slice(9).split(",");
      const key = line + "@" + name;
      current.functions.set(key, current.functions.get(key) || Number(count) > 0);
    } else if (current && row.startsWith("lcount:")) {
      const [line, count] = row.slice(7).split(",");
      current.lines.set(line, current.lines.get(line) || Number(count) > 0);
    }
  }
}

function summarize(records) {
  const result = {};
  for (const metric of ["lines", "functions"]) {
    const counts = records.flatMap(record => [...record[metric].values()]);
    result[metric] = { covered: counts.filter(Boolean).length, total: counts.length };
  }
  return result;
}

const work = fs.mkdtempSync(path.join(tmpdir(), "react-hash-native-"));
try {
  for (const family of ["DIGESTS", "CIPHER", "PQ", "PUBLICKEY"]) {
    const cwd = path.join(work, family);
    fs.mkdirSync(cwd);
    const run = (cmd, args) => execFileSync(cmd, args, { cwd, stdio: "inherit" });
    const cc = process.env.CC || "clang";
    const windows = process.platform === "win32";
    // Kernel addresses are wasm32 offsets. Map the test arena below 4 GiB.
    const linker = windows ? ["-Xlinker", "/BASE:0x400000", "-Xlinker", "/DYNAMICBASE:NO", "-Xlinker", "/FIXED"] : ["-no-pie"];
    const binary = path.join(cwd, windows ? "kernel.exe" : "kernel");
    run(cc, ["-O0", "--coverage", "-fno-builtin", "-DTEST_" + family, "-c", harness, "-o", "kernel.o"]);
    run(cc, ["--coverage", "kernel.o", "-o", binary, ...linker]);
    run(binary, []);
    run(process.env.LLVM_COV || "llvm-cov", ["gcov", "-i", "kernel.gcno"]);
    readCounts(cwd, "kernel.gcno.gcov");
  }
  const rsa = files.get("src/wasm/rsa.h");
  if (!rsa) throw new Error("Missing native RSA coverage");
  const totals = { native: summarize([...files.values()]), rsa: summarize([rsa]) };
  const details = Object.fromEntries([...files].map(([name, records]) => [name, summarize([records])]));
  report(path.join(root, "coverage"), "native", totals, details, {
    native: { lines: 92, functions: 93 }, rsa: { lines: 90, functions: 100 },
  });
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
