// Binaryen's disassembler and wasm2js have pinned output formats. Follow only
// calls from the ML-KEM exports: the PQ module also ships unrelated algorithms.
function inspect(text, format) {
  const bodies = new Map([...text.matchAll(format.functions)].map(m => [m[1], m[0]]));
  const seen = new Set();
  function visit(id) {
    if (seen.has(id)) return;
    seen.add(id);
    const body = bodies.get(id);
    if (!body) throw new Error("Missing ML-KEM kernel function " + id);
    if (format.forbidden.test(body)) throw new Error("Review unexpected division, remainder or indirect call in ML-KEM " + id);
    for (const call of body.matchAll(format.calls)) {
      if (format.internal(call[1], bodies)) visit(call[1]);
    }
  }
  for (const entry of ["kem_keygen", "kem_encap", "kem_decap"]) {
    const match = text.match(format.exported(entry));
    if (!match) throw new Error("Missing ML-KEM export " + entry);
    visit(match[1]);
  }
}

module.exports = function checkMlKemBuild(wat, js) {
  inspect(wat, {
    functions: /^ \(func (\$[\w.$-]+)\b[^]*?^ \)/gm,
    exported: name => new RegExp('\\(export "' + name + '" \\(func (\\$[\\w.$-]+)\\)\\)'),
    calls: /\(call (\$[\w.$-]+)/g,
    internal: () => true,
    forbidden: /\b(?:call_indirect|i(?:32|64)\.(?:div|rem)_[su])\b/,
  });
  inspect(js, {
    functions: /^ function ([\w$]+)\([^]*?^ \}/gm,
    exported: name => new RegExp('"' + name + '": (\\$\\d+)'),
    calls: /([\w$]+)\(/g,
    internal: (name, bodies) => bodies.has(name),
    forbidden: /[/%]/,
  });
};
