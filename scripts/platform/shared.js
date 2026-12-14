import { useEffect, useState } from "react";
import { useSha256 } from "react-hash/hooks/sha256";
import { sha256 } from "react-hash/sha256";
import { encodeBytes, decodeBytes } from "react-hash/codecs";
import { generateKey, encrypt, decrypt } from "react-hash/aes128-gcm";
import { ed25519Verify } from "react-hash/ed25519";
import { pbkdf2 } from "react-hash/pbkdf2-sha256";
import { digestBytes } from "react-hash/core/wasm";

const empty = new Uint8Array();
const abc = Uint8Array.of(97, 98, 99);
const shaEmpty = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
const shaAbc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
const hex = bytes => encodeBytes(bytes, "hex");

function check(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkWasm() {
  // SHA-512 at this length uses the optional module. Count successful instantiation
  // so a broken Wasm build cannot pass the accelerated case by falling back.
  const wasm = globalThis.WebAssembly;
  const original = wasm?.instantiate;
  let instances = 0;
  if (wasm) {
    wasm.instantiate = async (...args) => {
      const result = await original.apply(wasm, args);
      instances++;
      return result;
    };
  }
  try {
    const digest = await digestBytes(new Uint8Array(65536), "SHA-512");
    check(hex(digest) === "73e4153936dab198397b74ee9efc26093dda721eaab2f8d92786891153b45b04265a161b169c988edb0db2c53124607b6eaaa816559c5ce54f3dbc9fa6a7a4b2", "SHA-512 vector");
    if (wasm) check(instances > 0, "Wasm acceleration silently fell back");
    return wasm ? "wasm" : "portable fallback";
  } finally {
    if (wasm) wasm.instantiate = original;
  }
}

async function operations() {
  check(hex(await sha256(abc)) === shaAbc, "SHA-256 vector");
  const key = generateKey();
  const packet = await encrypt(key, abc, abc);
  check(hex(await decrypt(key, packet, abc)) === "616263", "AES-GCM round trip");
  packet[packet.length - 1] ^= 1;
  let rejected = false;
  try { await decrypt(key, packet, abc); } catch { rejected = true; }
  check(rejected, "AES-GCM accepted a modified tag");

  // RFC 8032 section 7.1, test 1.
  const publicKey = decodeBytes("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "hex");
  const signature = decodeBytes("e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155" +
    "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b", "hex");
  check(await ed25519Verify(publicKey, empty, signature), "Ed25519 vector");
  const start = Date.now();
  const derived = await pbkdf2(decodeBytes("password", "utf8"), decodeBytes("salt", "utf8"), {iterations: 4096, length: 32});
  check(hex(derived) === "c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a", "PBKDF2 vector");
  const pbkdf2Ms = Date.now() - start;
  return { pbkdf2Ms, sha512Backend: await checkWasm() };
}

export function Probe({ report }) {
  const [digest, setMessage] = useSha256(empty);
  const [updated, setUpdated] = useState(false);
  useEffect(() => {
    if (digest === undefined) return;
    let active = true;
    async function run() {
      if (!updated) {
        check(hex(digest) === shaEmpty, "initial hook value");
        setUpdated(true);
        setMessage(abc);
      } else {
        check(hex(digest) === shaAbc, "updated hook value");
        const result = await operations();
        if (active) report({ ok: true, ...result });
      }
    }
    run().catch(error => { if (active) report({ ok: false, error: String(error.stack || error) }); });
    return () => { active = false; };
  }, [digest, updated, setMessage, report]);
  return null;
}
