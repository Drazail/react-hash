const assert = require("node:assert/strict");
const fs = require("node:fs");
const result = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
console.log(result);
assert.equal(result.ok, true, result.error);
assert.equal(result.platform, process.argv[3]);
assert.equal(result.hermes, true);
assert.ok(["wasm", "portable fallback"].includes(result.sha512Backend));
