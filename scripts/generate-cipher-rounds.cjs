// Specialize the existing ChaCha quarter round and 22-bit Poly1305 convolution
// for fixed offsets. Generated code has no key-dependent branches or indices.
module.exports = function generateCipherRounds() {
  const code = ["export function permute(state, out) {"];
  for (let i = 0; i < 16; i++) code.push(`  let x${i} = state[${i}] | 0;`);
  code.push("  for (let i = 0; i < 10; i++) {");
  function addRotate(a, b, d, bits) {
    code.push(`    x${a} = (x${a} + x${b}) | 0;`,
      `    x${d} ^= x${a}; x${d} = (x${d} << ${bits}) | (x${d} >>> ${32-bits});`);
  }
  for (const diagonal of [0, 1]) for (let a = 0; a < 4; a++) {
    const b = 4 + (a + diagonal) % 4, c = 8 + (a + 2*diagonal) % 4;
    const d = 12 + (a + 3*diagonal) % 4;
    addRotate(a,b,d,16); addRotate(c,d,b,12);
    addRotate(a,b,d,8); addRotate(c,d,b,7);
  }
  code.push("  }");
  for (let i = 0; i < 16; i++) code.push(`  out[${i}] = x${i};`);
  code.push("}", "export function authenticateSegment(h, r, bytes) {");
  for (let i = 0; i < 6; i++) {
    code.push(`  const r${i} = r[${i}];`, `  let h${i} = h[${i}];`);
    if (i) code.push(`  const wrapped${i} = 20 * r${i};`);
  }
  code.push("  for (let offset = 0; offset < bytes.length; offset += 16) {");
  // Five 22-bit limbs and one 20-bit limb represent 130 bits. With B=2^22,
  // B^6 = 2^132 is congruent to 20 modulo 2^130-5. Preweight wrapped
  // key coefficients by 20. Each of the six products is below
  // (2*B+256)*20*B, so the entire sum including carry fits exactly in 53 bits.
  for (let i = 0; i < 6; i++) {
    const start = Math.floor(22*i / 8), shift = 22*i % 8;
    const parts = [];
    for (let j = 0; start+j < 16 && j*8 < shift+22; j++) {
      parts.push(`(bytes[offset + ${start+j}] << ${8*j})`);
    }
    code.push(`    const a${i} = h${i} + (((${parts.join(" | ")}) >>> ${shift}) & 0x3fffff)${i === 5 ? " + 0x40000" : ""};`);
  }
  code.push("    let sum, carry = 0;");
  for (let i = 0; i < 6; i++) {
    const products = Array.from({length: 6}, (_, j) => {
      const k = i-j;
      return k >= 0 ? `a${j} * r${k}` : `a${j} * wrapped${6+k}`;
    });
    const radix = i === 5 ? 2 ** 20 : 2 ** 22;
    code.push(`    sum = carry + ${products.join(" + ")};`, `    carry = Math.floor(sum / ${radix});`,
      `    h${i} = sum - carry * ${radix};`);
  }
  // Fold at bit 130. Carry into limb 1 now so no next-block input can grow unbounded.
  code.push("    sum = h0 + 5 * carry;", "    carry = Math.floor(sum / 4194304);",
    "    h0 = sum - carry * 4194304;", "    h1 += carry;", "  }");
  for (let i = 0; i < 6; i++) code.push(`  h[${i}] = h${i};`);
  code.push("}");
  return code.join("\n") + "\n";
};
