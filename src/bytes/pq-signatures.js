import { byteView } from "./codecs.js";
import { fixed } from "./publickey-io.js";
import { randomBytes } from "./random.js";

function signatureProfile(run, prefix, seedLength, pkLength, skLength, sigLength, randLength) {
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

export function mlDsaFunctions(run) {
  const { generate, sign, verify } = signatureProfile(run, "dsa", 32, 1952, 4032, 3309, 32);
  return { generateMlDsa65KeyPair: generate, mlDsa65Sign: sign, mlDsa65Verify: verify };
}
export function slhDsaFunctions(run) {
  const { generate, sign, verify } = signatureProfile(run, "slh", 48, 32, 64, 7856, 16);
  return { generateSlhDsaShake128sKeyPair: generate, slhDsaShake128sSign: sign, slhDsaShake128sVerify: verify };
}
