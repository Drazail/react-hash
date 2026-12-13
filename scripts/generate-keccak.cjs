// Generate one Keccak-f[1600] round with fixed lane indices and rotate counts.
// The 24 rounds still share one loop. No runtime code generation is required.
module.exports = function generateKeccak() {
  const lines = [];
  const emit = line => lines.push(line);
  const rotations = [0,1,62,28,27, 36,44,6,55,20, 3,10,43,25,39, 41,45,15,21,8, 18,2,61,56,14];
  // Split a lane into even and odd bits. A 64-bit rotation becomes two native 32-bit rotates.
  const halves = ["e", "o"];
  const opposite = side => side === "e" ? "o" : "e";
  const constants = [];
  let lfsr = 1;
  for (let round = 0; round < 24; round++) {
    let value = 0n;
    for (let j = 0; j < 7; j++) {
      if (lfsr & 1) value ^= 1n << BigInt((1 << j) - 1);
      lfsr = ((lfsr << 1) ^ ((lfsr & 128) ? 0x71 : 0)) & 255;
    }
    for (const plane of [0, 1]) {
      let word = 0;
      for (let bit = 0; bit < 32; bit++) word |= Number((value >> BigInt(2*bit + plane)) & 1n) << bit;
      constants.push(word);
    }
  }
  emit("const rc = new Int32Array([" + constants.join(", ") + "]);");
  const index = (lane, side) => 2 * lane + (side === "o" ? 1 : 0);
  emit("export function permute(state, scratch) {");
  emit("  let src = state, dst = scratch;");
  emit("  for (let round = 0; round < 48; round += 2) {");
  for (const side of halves) for (let x = 0; x < 5; x++) {
    const column = Array.from({ length: 5 }, (_, y) => `src[${index(x+5*y, side)}]`);
    emit(`    const c${side}${x} = ${column.join(" ^ ")};`);
  }
  for (const side of halves) for (let x = 0; x < 5; x++) {
    const next = (x + 1) % 5;
    const rotated = side === "e" ? `((co${next} << 1) | (co${next} >>> 31))` : `ce${next}`;
    emit(`    const d${side}${x} = c${side}${(x+4)%5} ^ ${rotated};`);
  }
  // Compute each destination row from the unchanged input. Only five rotated
  // lanes need to be live for Chi, even on register-constrained engines.
  for (let row = 0; row < 5; row++) {
    emit("    {");
    for (let y = 0; y < 5; y++) {
      const x = (3 * row + y) % 5; // Invert row = (2*x + 3*y) mod 5.
      const lane = x + 5*y, rotation = rotations[lane];
      for (const side of halves) emit(`      const a${side}${y} = src[${index(lane, side)}] ^ d${side}${x};`);
      for (const side of halves) {
        const source = "a" + (rotation % 2 ? opposite(side) : side) + y;
        const shift = Math.floor((rotation + (side === "e" ? 1 : 0)) / 2) % 32;
        const value = shift ? `(${source} << ${shift}) | (${source} >>> ${32-shift})` : source;
        emit(`      const b${side}${y} = ${value};`);
      }
    }
    for (const side of halves) for (let x = 0; x < 5; x++) {
      const iota = row || x ? "" : (side === "e" ? " ^ rc[round]" : " ^ rc[round + 1]");
      emit(`      dst[${index(5*row+x,side)}] = b${side}${x} ^ (~b${side}${(x+1)%5} & b${side}${(x+2)%5})${iota};`);
    }
    emit("    }");
  }
  emit("    const previous = src; src = dst; dst = previous;");
  emit("  }");
  emit("}");
  return lines.join("\n") + "\n";
};
