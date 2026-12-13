// Emit fixed rotations, message indices, and register permutations at build time.
// The generated hot loops have no helper dispatch or runtime-generated code.
const names = "abcdefgh".split("");
const rotate = (value, bits) => `((${value} << ${bits}) | (${value} >>> ${32 - bits}))`;
function registers(count, round) {
  return names.slice(0, count).map((_, i) => names[(i + count - round % count) % count]);
}
function init(count) {
  return names.slice(0, count).map((v, i) => `  let ${v} = H[${i}] | 0;`);
}
function finish(count) {
  return names.slice(0, count).map((v, i) => `  H[${i}] = (H[${i}] + ${v}) | 0;`);
}

function md5(fromBytes) {
  const name = fromBytes ? "md5ByteRounds" : "md5Rounds";
  const code = [`export function ${name}(H, M, offset) {`, ...init(4), "  let sum;"];
  const shifts = [[7,12,17,22], [5,9,14,20], [4,11,16,23], [6,10,15,21]];
  for (let i = 0; i < 16; i++) {
    const read = fromBytes ? `M.getInt32(offset + ${4*i}, true)` : `M[offset + ${i}] | 0`;
    code.push(`  const m${i} = ${read};`);
  }
  for (let i = 0; i < 64; i++) {
    const group = i >>> 4;
    const [a,b,c,d] = registers(4, i);
    const f = [`${d} ^ (${b} & (${c} ^ ${d}))`, `${c} ^ (${d} & (${b} ^ ${c}))`,
      `${b} ^ ${c} ^ ${d}`, `${c} ^ (${b} | ~${d})`][group];
    const m = [i, 5*i+1, 3*i+5, 7*i][group] % 16;
    const k = (Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0;
    code.push(`  sum = (${a} + (${f}) + m${m} + (${k})) | 0;`,
      `  ${a} = (${rotate("sum", shifts[group][i % 4])} + ${b}) | 0;`);
  }
  return [...code, ...finish(4), "}"];
}

function sha1() {
  const code = ["export function sha1Rounds(H, W) {", ...init(5)];
  const constants = [0x5a827999, 0x6ed9eba1, -0x70e44324, -0x359d3e2a];
  for (let group = 0; group < 4; group++) {
    code.push(`  for (let j = ${group * 20}; j < ${(group + 1) * 20}; j += 5) {`);
    for (let i = 0; i < 5; i++) {
      const [a,b,c,d,e] = registers(5, i);
      const f = [`${d} ^ (${b} & (${c} ^ ${d}))`, `${b} ^ ${c} ^ ${d}`,
        `(${b} & ${c}) | (${d} & (${b} | ${c}))`, `${b} ^ ${c} ^ ${d}`][group];
      code.push(`    ${e} = (${e} + ${rotate(a, 5)} + (${f}) + W[j + ${i}] + (${constants[group]})) | 0;`,
        `    ${b} = ${rotate(b, 30)};`);
    }
    code.push("  }");
  }
  return [...code, ...finish(5), "}"];
}

function sha256() {
  const code = ["export function sha256Rounds(H, W, K) {", ...init(8), "  let t;",
    "  for (let j = 0; j < 64; j += 8) {"];
  const sigma = (x, shifts) => shifts.map(n => rotate(x, 32 - n)).join(" ^ ");
  for (let i = 0; i < 8; i++) {
    const [a,b,c,d,e,f,g,h] = registers(8, i);
    code.push(
      `    t = (${h} + (${sigma(e,[6,11,25])}) + (${g} ^ (${e} & (${f} ^ ${g}))) + K[j + ${i}] + W[j + ${i}]) | 0;`,
      `    ${d} = (${d} + t) | 0;`,
      `    ${h} = (t + (${sigma(a,[2,13,22])}) + ((${a} & ${b}) | (${c} & (${a} | ${b})))) | 0;`
    );
  }
  return [...code, "  }", ...finish(8), "}"];
}

function sha512() {
  const code = ["export function sha512Rounds(H, W, K) {"];
  for (const [i, n] of names.entries()) code.push(`  let ${n}h = H[${i}].high | 0, ${n}l = H[${i}].low | 0;`);
  const sigma = (n, side, shifts) => shifts.map(shift => {
    const same = n + side, other = n + (side === "h" ? "l" : "h");
    const [left, right] = shift < 32 ? [same, other] : [other, same];
    return `((${left} >>> ${shift % 32}) | (${right} << ${32 - shift % 32}))`;
  }).join(" ^ ");
  code.push("  let low, high, nextA, nextE;", "  for (let j = 0; j < 160; j += 16) {");
  for (let i = 0; i < 8; i++) {
    const [a,b,c,d,e,f,g,h] = registers(8,i);
    const choose = side => `(${g}${side} ^ (${e}${side} & (${f}${side} ^ ${g}${side})))`;
    const majority = side => `((${a}${side} & ${b}${side}) | (${c}${side} & (${a}${side} | ${b}${side})))`;
    const k = 2*i;
    code.push(
      `    low = (${h}l >>> 0) + ((${sigma(e,"l",[14,18,41])}) >>> 0) + (${choose("l")} >>> 0) + (K[j+${k+1}] >>> 0) + (W[j+${k+1}] >>> 0);`,
      `    high = ${h}h + (${sigma(e,"h",[14,18,41])}) + ${choose("h")} + K[j+${k}] + W[j+${k}] + ((low / 0x100000000) | 0);`,
      `    nextE = (${d}l >>> 0) + (low >>> 0);`,
      `    nextA = (low >>> 0) + ((${sigma(a,"l",[28,34,39])}) >>> 0) + (${majority("l")} >>> 0);`,
      `    ${d}h = (${d}h + high + ((nextE / 0x100000000) | 0)) | 0; ${d}l = nextE | 0;`,
      `    ${h}h = (high + (${sigma(a,"h",[28,34,39])}) + ${majority("h")} + ((nextA / 0x100000000) | 0)) | 0; ${h}l = nextA | 0;`
    );
  }
  code.push("  }");
  for (const [i, n] of names.entries()) code.push(
    `  low = (H[${i}].low >>> 0) + (${n}l >>> 0);`,
    `  H[${i}].high = (H[${i}].high + ${n}h + ((low / 0x100000000) | 0)) | 0; H[${i}].low = low | 0;`
  );
  return [...code, "}"];
}

module.exports = () => ({ md5: [...md5(false), ...md5(true)], sha1: sha1(), sha256: sha256(), sha512: sha512() });
