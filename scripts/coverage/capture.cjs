const { writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");

// Node test workers and Jest environments have independent global objects.
function capture(realm) {
  if (!realm.__coverage__) return;
  const records = {};
  for (const [name, { s, f, b }] of Object.entries(realm.__coverage__)) records[name] = { s, f, b };
  writeFileSync(join(process.env.REACT_HASH_HITS, randomUUID() + ".json"), JSON.stringify(records));
}
module.exports = capture;
process.on("exit", () => capture(globalThis));
