import { rsaFunctions } from "./rsa-factory.js";
import { portableMath } from "./publickey-kernel.js";
export { rsaFunctions } from "./rsa-factory.js";
export const { generateRsaKeyPair, rs256Verify, rsaPssSign, rsaPssVerify, rsaOaepEncrypt, rsaOaepDecrypt } =
  rsaFunctions(portableMath);
