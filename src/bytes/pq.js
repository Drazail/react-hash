import { byteView } from "./codecs.js";
import { randomBytes } from "./random.js";
import { digestBytes } from "./hash.js";

export async function portablePq() {
  return (await import("../wasm/pq.generated.js")).createPqModule();
}

function fixed(input, n) {
  const view = byteView(input);
  if (view.length !== n) throw new RangeError("Expected " + n + " bytes");
  return view;
}

export async function portableMath() {
  return (await import("../wasm/publickey.generated.js")).createPublicKeyModule();
}
export function pqFunctions(
  create,
  math = portableMath,
  sha256 = (message) => digestBytes(message, "SHA-256"),
  wideHash = digestBytes,
) {
  // Operations below enter native code synchronously after initialization.
  // A cached instance is released only after outputs are copied and scratch is cleared.
  const available = new Map();
  async function run(operation, inputs, lengths, args = [], factory = create) {
    const owned = inputs.map((view) => view.slice());
    let module;
    try {
      const size = [...owned.map((v) => v.length), ...lengths].reduce((sum, n) => sum + n, 0);
      if (size > 0x7ff00000) throw new RangeError("Input exceeds module capacity");
      module = available.get(factory);
      if (module) available.delete(factory);
      else module = await factory();
      if (!module.pq_reserve(size)) throw new RangeError("Insufficient memory");
      const io = new Uint8Array(module.memory.buffer, module.pq_io(), size);
      let offset = 0;
      for (const data of owned) {
        io.set(data, offset);
        offset += data.length;
      }
      if (module[operation](...args) === 0) throw new Error("Invalid key encoding");
      return lengths.map((length) => {
        const out = io.slice(offset, offset + length);
        offset += length;
        return out;
      });
    } finally {
      for (const input of owned) input.fill(0);
      if (module) {
        const memory = new Uint8Array(module.memory.buffer);
        memory.fill(0, module.pq_stack_low(), module.pq_stack_high());
        memory.fill(0, module.pq_io());
        if (memory.length <= 1048576 && !available.has(factory)) available.set(factory, module);
      }
    }
  }
  async function expandKemSeed(seed) {
    const [publicKey, privateKey] = await run("kem_keygen", [fixed(seed, 64)], [1184, 2400]);
    return { publicKey, privateKey };
  }
  async function generateMlKem768KeyPair() {
    const seed = randomBytes(64);
    try {
      return await expandKemSeed(seed);
    } finally {
      seed.fill(0);
    }
  }
  async function mlKem768Encapsulate(publicKey) {
    const pk = fixed(publicKey, 1184),
      randomness = randomBytes(32);
    try {
      const [ciphertext, sharedSecret] = await run("kem_encap", [pk, randomness], [1088, 32]);
      return { ciphertext, sharedSecret };
    } finally {
      randomness.fill(0);
    }
  }
  async function mlKem768Decapsulate(privateKey, ciphertext) {
    const [secret] = await run("kem_decap", [fixed(privateKey, 2400), fixed(ciphertext, 1088)], [32]);
    return secret;
  }
  function signatureProfile(prefix, seedLength, pkLength, skLength, sigLength, randLength) {
    async function generate() {
      const seed = randomBytes(seedLength);
      try {
        const [publicKey, privateKey] = await run(prefix + "_keygen", [seed], [pkLength, skLength]);
        return { publicKey, privateKey };
      } finally {
        seed.fill(0);
      }
    }
    function parameters(message, context) {
      const msg = byteView(message),
        ctx = byteView(context);
      if (ctx.length > 255) throw new RangeError("Signature context exceeds 255 bytes");
      return { msg, ctx };
    }
    async function sign(privateKey, message, context = new Uint8Array(0)) {
      const sk = fixed(privateKey, skLength),
        { msg, ctx } = parameters(message, context);
      const rnd = randomBytes(randLength);
      try {
        const [sig] = await run(prefix + "_sign", [sk, rnd, ctx, msg], [sigLength], [ctx.length, msg.length]);
        return sig;
      } finally {
        rnd.fill(0);
      }
    }
    async function verify(publicKey, message, signature, context = new Uint8Array(0)) {
      const pk = fixed(publicKey, pkLength),
        { msg, ctx } = parameters(message, context),
        sig = byteView(signature);
      if (sig.length !== sigLength) return false;
      const [valid] = await run(prefix + "_verify", [pk, sig, ctx, msg], [1], [ctx.length, msg.length]);
      return valid[0] === 1;
    }
    return { generate, sign, verify };
  }
  function primeCurve(bits, orderHex, hashMessage) {
    const order = Uint8Array.from(orderHex.match(/../g), (pair) => parseInt(pair, 16));
    const size = order.length,
      width = 4 * Math.ceil(size / 4),
      padding = width - size;
    const pad = (bytes) => {
      if (bytes.length === width) return bytes;
      const out = new Uint8Array(width);
      out.set(bytes, width - bytes.length);
      return out;
    };
    function privateScalar(raw) {
      const value = fixed(raw, size),
        out = new Uint8Array(width);
      out.set(value, padding);
      return out;
    }
    function point(input, toKernel) {
      const from = toKernel ? size : width,
        to = toKernel ? width : size;
      const raw = fixed(input, 2 * from + 1);
      const out = new Uint8Array(2 * to + 1);
      out[0] = raw[0];
      for (let i = 0; i < 2; i++) {
        const start = 1 + i * from + Math.max(0, from - to);
        out.set(raw.subarray(start, start + Math.min(from, to)), 1 + i * to + Math.max(0, to - from));
      }
      return out;
    }
    function randomScalar() {
      for (let attempt = 0; attempt < 128; attempt++) {
        const key = randomBytes(size);
        key[0] &= 255 >>> (8 * size - bits);
        let less = 0,
          more = 0,
          nonzero = 0;
        for (let i = 0; i < size; i++) {
          const undecided = 1 ^ (less | more);
          less |= undecided & ((key[i] - order[i]) >>> 31);
          more |= undecided & ((order[i] - key[i]) >>> 31);
          nonzero |= key[i];
        }
        if (less && nonzero) return key;
        key.fill(0);
      }
      throw new Error("Unable to generate curve scalar");
    }
    const op = (name, parts, sizes) => run("p256_" + name, parts, sizes, [bits], math);
    async function publicKey(raw) {
      const sk = privateScalar(raw);
      try {
        return point((await op("public", [sk], [2 * width + 1]))[0], false);
      } finally {
        sk.fill(0);
      }
    }
    async function generate() {
      const privateKey = randomScalar();
      try {
        return { privateKey, publicKey: await publicKey(privateKey) };
      } catch (error) {
        privateKey.fill(0);
        throw error;
      }
    }
    async function agree(raw, peer) {
      const pk = point(peer, true),
        sk = privateScalar(raw);
      try {
        return (await op("agree", [sk, pk], [width]))[0].subarray(padding);
      } finally {
        sk.fill(0);
      }
    }
    async function sign(raw, message) {
      const sk = privateScalar(raw),
        k = randomScalar(),
        nonce = pad(k);
      try {
        const digest = pad(await hashMessage(message));
        const [r, s] = await op("sign_hash", [sk, nonce, digest], [width, width]);
        const out = new Uint8Array(2 * size);
        out.set(r.subarray(padding));
        out.set(s.subarray(padding), size);
        return out;
      } finally {
        sk.fill(0);
        k.fill(0);
        nonce.fill(0);
      }
    }
    async function verify(raw, message, signature) {
      const pk = point(raw, true),
        sig = byteView(signature).slice();
      if (sig.length !== 2 * size) return false;
      const digest = pad(await hashMessage(message));
      const [result] = await op(
        "verify_hash",
        [pk, pad(sig.subarray(0, size)), pad(sig.subarray(size)), digest],
        [1],
      );
      return result[0] === 1;
    }
    return { publicKey, generate, agree, sign, verify };
  }
  const ec256 = primeCurve(256, "ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551", sha256);
  const ec384 = primeCurve(
    384,
    "ffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973",
    (message) => wideHash(message, "SHA-384"),
  );
  const ec521 = primeCurve(
    521,
    "01fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa51868783bf2f966b7fcc0148f709a5d03bb5c9b8899c47aebb6fb71e91386409",
    (message) => wideHash(message, "SHA-512"),
  );
  const slh = signatureProfile("slh", 48, 32, 64, 7856, 16);
  const dsa = signatureProfile("dsa", 32, 1952, 4032, 3309, 32);
  return {
    p256PublicKey: ec256.publicKey,
    generateP256KeyPair: ec256.generate,
    p256Agree: ec256.agree,
    p256Sign: ec256.sign,
    p256Verify: ec256.verify,
    p384PublicKey: ec384.publicKey,
    generateP384KeyPair: ec384.generate,
    p384Agree: ec384.agree,
    p384Sign: ec384.sign,
    p384Verify: ec384.verify,
    p521PublicKey: ec521.publicKey,
    generateP521KeyPair: ec521.generate,
    p521Agree: ec521.agree,
    p521Sign: ec521.sign,
    p521Verify: ec521.verify,
    expandKemSeed,
    generateMlKem768KeyPair,
    mlKem768Encapsulate,
    mlKem768Decapsulate,
    generateMlDsa65KeyPair: dsa.generate,
    mlDsa65Sign: dsa.sign,
    mlDsa65Verify: dsa.verify,
    generateSlhDsaShake128sKeyPair: slh.generate,
    slhDsaShake128sSign: slh.sign,
    slhDsaShake128sVerify: slh.verify,
  };
}
export const {
  p384PublicKey,
  generateP384KeyPair,
  p384Agree,
  p384Sign,
  p384Verify,
  p521PublicKey,
  generateP521KeyPair,
  p521Agree,
  p521Sign,
  p521Verify,
  p256PublicKey,
  generateP256KeyPair,
  p256Agree,
  p256Sign,
  p256Verify,
  generateMlKem768KeyPair,
  mlKem768Encapsulate,
  mlKem768Decapsulate,
  generateMlDsa65KeyPair,
  mlDsa65Sign,
  mlDsa65Verify,
  generateSlhDsaShake128sKeyPair,
  slhDsaShake128sSign,
  slhDsaShake128sVerify,
} = pqFunctions(portablePq);
