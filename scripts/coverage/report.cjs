const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

// Write the evidence even when a threshold fails.
module.exports = function report(directory, name, totals, files, minimums) {
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, name + ".json"), JSON.stringify({ totals, files, minimums }, null, 2));
  const failures = [];
  for (const [group, limits] of Object.entries(minimums)) {
    for (const [metric, floor] of Object.entries(limits)) {
      const count = totals[group][metric];
      const pct = 100 * count.covered / count.total;
      console.log(`${group} ${metric}: ${count.covered}/${count.total} (${pct.toFixed(2)}%, minimum ${floor}%)`);
      if (!(pct >= floor)) failures.push(group + " " + metric);
    }
  }
  if (failures.length) throw new Error("Coverage below baseline: " + failures.join(", "));
};
