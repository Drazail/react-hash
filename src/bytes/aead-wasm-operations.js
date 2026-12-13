import { byteView } from "./codecs.js";
import { encryptWith, decryptWith } from "./aead-packet.js";

async function wasmTransform(operation,profile,rawKey,nonce,input,aad) {
  const key=byteView(rawKey).slice(),data=byteView(input).slice(),ad=byteView(aad).slice();
  try{
    const {cipherAead,portableCipher}=await import("./cipher-kernel.js");
    let module;
    if(typeof WebAssembly==="object"){
      try{module=await (await import("react-hash/dist/wasm-cipher.mjs")).create();}catch{}
    }
    return cipherAead(module||await portableCipher(),operation,profile,key,nonce,data,ad);
  }finally{key.fill(0);data.fill(0);}
}
export const encryptWasm=(...args)=>encryptWith(wasmTransform,...args);
export const decryptWasm=(...args)=>decryptWith(wasmTransform,...args);
