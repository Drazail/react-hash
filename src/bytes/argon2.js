import { byteView, encodeBytes, decodeBytes } from "./codecs.js";
import { runDigest } from "./extended-digests.js";
import { randomBytes } from "./random.js";
import { equalTags } from "./platform.js";

const defaults = { memoryKiB: 65536, passes: 3, lanes: 1, length: 32 };
const empty = new Uint8Array(0);
function parameters(options) {
  const { memoryKiB, passes, lanes, length } = { ...defaults, ...options };
  function between(n, min, max) {
    return Number.isSafeInteger(n) && n >= min && n <= max;
  }
  if (
    !between(lanes, 1, 16) ||
    !between(memoryKiB, 8 * lanes, 262144) ||
    !between(passes, 1, 10) ||
    !between(length, 4, 1024)
  )
    throw new RangeError("Invalid Argon2id parameters");
  return { memoryKiB, passes, lanes, length };
}
function u32(n) {
  return Uint8Array.of(n, n >>> 8, n >>> 16, n >>> 24);
}
function variableHash(module, parts, length) {
  let value = runDigest(module, 3, [u32(length), ...parts], Math.min(64, length));
  if (length <= 64) return value;
  const result = new Uint8Array(length);
  let offset = 0;
  while (length - offset > 64) {
    result.set(value.subarray(0, 32), offset);
    offset += 32;
    const next = runDigest(module, 3, [value], Math.min(64, length - offset));
    value.fill(0);
    value = next;
  }
  result.set(value, offset);
  value.fill(0);
  return result;
}

export async function deriveArgon(create, password, salt, options) {
  const { memoryKiB, passes, lanes, length } = parameters(options);
  const saltView = byteView(salt);
  if (saltView.length < 8) throw new RangeError("Expected at least eight salt bytes");
  const fields = [password, saltView, options?.secret ?? empty, options?.associatedData ?? empty].map(
    byteView,
  );
  if (fields.some((v) => v.length > 0xffffffff)) throw new RangeError("Argon2id field exceeds 32-bit length");
  const inputs = fields.map((v) => v.slice());
  const signal = options?.signal;
  const blocks = Math.floor(memoryKiB / (4 * lanes)) * 4 * lanes;
  const laneLength = blocks / lanes,
    segmentLength = laneLength / 4;
  let module, initial, tail;
  function check() {
    if (signal?.aborted) throw Error("Argon2id aborted");
  }
  try {
    check();
    module = await create();
    if (!module.argon_reserve(blocks)) throw new RangeError("Insufficient memory for Argon2id");
    const arena = new Uint8Array(module.memory.buffer, module.argon_base(), blocks * 1024);
    const preimage = [lanes, length, memoryKiB, passes, 19, 2].map(u32);
    for (const input of inputs) preimage.push(u32(input.length), input);
    initial = runDigest(module, 3, preimage, 64);
    for (let lane = 0; lane < lanes; lane++) {
      for (let index = 0; index < 2; index++) {
        const block = variableHash(module, [initial, u32(index), u32(lane)], 1024);
        arena.set(block, (lane * laneLength + index) * 1024);
        block.fill(0);
      }
    }
    let sinceYield = 0;
    for (let pass = 0; pass < passes; pass++) {
      for (let slice = 0; slice < 4; slice++) {
        for (let lane = 0; lane < lanes; lane++) {
          const first = pass === 0 && slice === 0 ? 2 : 0;
          for (let i = first; i < segmentLength; i += 256) {
            check();
            const count = Math.min(256, segmentLength - i);
            module.argon_segment(blocks, passes, lanes, pass, slice, lane, i, count);
            sinceYield += count;
            if (sinceYield >= 2048) {
              await new Promise((resolve) => setTimeout(resolve, 0));
              sinceYield = 0;
            }
          }
        }
      }
    }
    check();
    tail = new Uint8Array(1024);
    for (let lane = 0; lane < lanes; lane++) {
      const offset = ((lane + 1) * laneLength - 1) * 1024;
      for (let i = 0; i < 1024; i++) tail[i] ^= arena[offset + i];
    }
    return variableHash(module, [tail], length);
  } finally {
    for (const input of inputs) input.fill(0);
    if (tail) tail.fill(0);
    if (initial) initial.fill(0);
    if (module) new Uint8Array(module.memory.buffer).fill(0);
  }
}

function base64(bytes) {
  return encodeBytes(bytes, "base64").replace(/=+$/, "");
}
function parseRecord(record) {
  if (typeof record !== "string" || record.length > 3000) throw new Error("Invalid password record");
  const match =
    /^\$argon2id\$v=19\$m=([1-9][0-9]*),t=([1-9][0-9]*),p=([1-9][0-9]*)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(
      record,
    );
  if (!match || match[0] !== record) throw new Error("Invalid password record");
  function decode(text) {
    return decodeBytes(text.padEnd(Math.ceil(text.length / 4) * 4, "="), "base64");
  }
  const salt = decode(match[4]),
    tag = decode(match[5]);
  if (salt.length < 8 || salt.length > 1024) throw new RangeError("Invalid PHC salt length");
  return {
    salt,
    tag,
    ...parameters({ memoryKiB: +match[1], passes: +match[2], lanes: +match[3], length: tag.length }),
  };
}
export function passwordNeedsRehash(record, target) {
  const got = parseRecord(record),
    desired = parameters(target);
  return Object.keys(desired).some((key) => desired[key] !== got[key]);
}
export async function createRecord(create, password, options) {
  const p = parameters(options),
    salt = randomBytes(16);
  const tag = await deriveArgon(create, password, salt, p);
  try {
    return (
      "$argon2id$v=19$m=" +
      p.memoryKiB +
      ",t=" +
      p.passes +
      ",p=" +
      p.lanes +
      "$" +
      base64(salt) +
      "$" +
      base64(tag)
    );
  } finally {
    tag.fill(0);
  }
}
export async function verifyRecord(create, password, record) {
  const p = parseRecord(record);
  const tag = await deriveArgon(create, password, p.salt, p);
  try {
    return equalTags(tag, p.tag);
  } finally {
    tag.fill(0);
  }
}
async function portable() {
  return (await import("../wasm/digests.generated.js")).createDigestModule();
}
export const argon2id = (password, salt, options) => deriveArgon(portable, password, salt, options);
export const hashPassword = (password, options) => createRecord(portable, password, options);
export const verifyPassword = (password, record) => verifyRecord(portable, password, record);
