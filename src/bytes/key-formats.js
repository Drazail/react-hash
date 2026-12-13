import { create as createPublicKeyModule } from "../wasm/key-validation.generated.js";
import { byteView } from "./codecs.js";

// DER AlgorithmIdentifier contents. RFC 8410 requires absent Ed/X parameters.
const p256Oid = Uint8Array.of(6, 8, 42, 134, 72, 206, 61, 3, 1, 7);
const ecOids = new Map([
  ["P-256", p256Oid],
  ["P-384", Uint8Array.of(6, 5, 43, 129, 4, 0, 34)],
  ["P-521", Uint8Array.of(6, 5, 43, 129, 4, 0, 35)],
]);
const scalarSize = (name) => (name === "P-521" ? 66 : name === "P-384" ? 48 : 32);
const algorithms = new Map([
  ...Array.from(ecOids, ([name, oid]) => [name, Uint8Array.of(6, 7, 42, 134, 72, 206, 61, 2, 1, ...oid)]),
  ["X25519", Uint8Array.of(6, 3, 43, 101, 110)],
  ["Ed25519", Uint8Array.of(6, 3, 43, 101, 112)],
]);
function algorithm(name) {
  const a = algorithms.get(name);
  if (!a) throw new RangeError("Unknown curve");
  return a;
}
function fail() {
  throw new Error("Invalid DER encoding");
}
function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, v) => n + v.length, 0));
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}
function tlv(tag, ...parts) {
  const data = concat(parts),
    n = data.length;
  if (n > 255) fail();
  return concat([Uint8Array.of(tag, ...(n < 128 ? [n] : [129, n])), data]);
}
function reader(data) {
  let pos = 0;
  return {
    field(tag) {
      if (data[pos++] !== tag || pos >= data.length) fail();
      let length = data[pos++];
      if (length & 128) {
        if (length !== 129 || pos >= data.length) fail();
        length = data[pos++];
        if (length < 128) fail();
      }
      if (pos + length > data.length) fail();
      const v = data.subarray(pos, pos + length);
      pos += length;
      return v;
    },
    peek() {
      return data[pos];
    },
    done() {
      if (pos !== data.length) fail();
    },
  };
}
function contents(bytes, tag) {
  const r = reader(byteView(bytes)),
    v = r.field(tag);
  r.done();
  return v;
}
function same(a, b) {
  if (a.length !== b.length || a.some((x, i) => x !== b[i])) fail();
}
function keyLength(v, n) {
  if (v.length !== n) fail();
  return v;
}
function pub(name, bytes) {
  const v = keyLength(byteView(bytes), ecOids.has(name) ? 2 * scalarSize(name) + 1 : 32);
  if (ecOids.has(name) && v[0] !== 4) fail();
  return v;
}
// Imports are synchronous. Instantiate a private kernel only when a NIST
// key is imported; wipe both the input arena and native scratch afterwards.
function validateEc(name, scalar, point) {
  const module = createPublicKeyModule();
  if (!module.pq_reserve((scalar?.length || 0) + (point?.length || 0))) fail();
  const memory = new Uint8Array(module.memory.buffer);
  try {
    const offset = module.pq_io();
    if (scalar) memory.set(scalar, offset);
    if (point) memory.set(point, offset + (scalar?.length || 0));
    if (!module.ec_validate_key(Number(name.slice(2)), +!!scalar, +!!point)) fail();
  } finally {
    memory.fill(0);
  }
}
export function exportSpki(name, publicKey) {
  return tlv(48, tlv(48, algorithm(name)), tlv(3, Uint8Array.of(0), pub(name, publicKey)));
}
export function importSpki(name, der) {
  const r = reader(contents(der, 48));
  same(r.field(48), algorithm(name));
  const bits = r.field(3);
  if (bits[0] !== 0) fail();
  r.done();
  const key = pub(name, bits.subarray(1)).slice();
  if (ecOids.has(name)) validateEc(name, null, key);
  return key;
}
export function exportPkcs8(name, privateKey) {
  const key = tlv(4, keyLength(byteView(privateKey), scalarSize(name)));
  const inner = ecOids.has(name) ? tlv(48, tlv(2, Uint8Array.of(1)), key) : key;
  return tlv(48, tlv(2, Uint8Array.of(0)), tlv(48, algorithm(name)), tlv(4, inner));
}
export function importPkcs8(name, der) {
  const r = reader(contents(der, 48));
  same(r.field(2), [0]);
  same(r.field(48), algorithm(name));
  const inner = r.field(4);
  r.done();
  if (!ecOids.has(name)) return keyLength(contents(inner, 4), 32).slice();
  const ec = reader(contents(inner, 48));
  same(ec.field(2), [1]);
  const scalar = keyLength(ec.field(4), scalarSize(name));
  if (ec.peek() === 160) same(ec.field(160), ecOids.get(name));
  let point;
  if (ec.peek() === 161) {
    const bits = contents(ec.field(161), 3);
    if (bits[0] !== 0) fail();
    point = pub(name, bits.subarray(1));
  }
  ec.done();
  const key = scalar.slice();
  try { validateEc(name, key, point); }
  catch (error) { key.fill(0); throw error; }
  return key;
}
function unsigned(v) {
  let i = 0;
  while (i + 1 < v.length && !v[i]) i++;
  const raw = v.subarray(i);
  return raw[0] & 128 ? concat([Uint8Array.of(0), raw]) : raw;
}
export function p256SignatureToDer(signature) {
  const s = keyLength(byteView(signature), 64);
  return tlv(48, tlv(2, unsigned(s.subarray(0, 32))), tlv(2, unsigned(s.subarray(32))));
}
export function p256SignatureFromDer(der) {
  const r = reader(contents(der, 48)),
    raw = new Uint8Array(64);
  for (let i = 0; i < 2; i++) {
    let v = r.field(2);
    if (!v.length || v[0] & 128 || (v.length > 1 && !v[0] && !(v[1] & 128))) fail();
    if (v.length > 1 && !v[0]) v = v.subarray(1);
    if (v.length > 32) fail();
    raw.set(v, (i + 1) * 32 - v.length);
  }
  r.done();
  return raw;
}
