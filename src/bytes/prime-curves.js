import { byteView } from "./codecs.js";
import { fixed } from "./publickey-io.js";
import { randomBytes } from "./random.js";

function primeCurve(run, bits, orderHex, hashMessage) {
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
  const op = (name, parts, sizes) => run("p256_" + name, parts, sizes, [bits]);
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
      view = byteView(signature);
    if (view.length !== 2 * size) return false;
    const sig = view.slice();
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

export function p256Functions(run, hash) {
  const { publicKey, generate, agree, sign, verify } = primeCurve(run, 256, "ffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551", hash);
  return { p256PublicKey: publicKey, generateP256KeyPair: generate, p256Agree: agree, p256Sign: sign, p256Verify: verify };
}
export function p384Functions(run, hash) {
  const { publicKey, generate, agree, sign, verify } = primeCurve(run, 384, "ffffffffffffffffffffffffffffffffffffffffffffffffc7634d81f4372ddf581a0db248b0a77aecec196accc52973", hash);
  return { p384PublicKey: publicKey, generateP384KeyPair: generate, p384Agree: agree, p384Sign: sign, p384Verify: verify };
}
export function p521Functions(run, hash) {
  const { publicKey, generate, agree, sign, verify } = primeCurve(run, 521, "01fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffa51868783bf2f966b7fcc0148f709a5d03bb5c9b8899c47aebb6fb71e91386409", hash);
  return { p521PublicKey: publicKey, generateP521KeyPair: generate, p521Agree: agree, p521Sign: sign, p521Verify: verify };
}
