import { generateKey, encrypt, decrypt } from "react-hash/aead";
import { decodeBytes, encodeBytes } from "react-hash/core";
import rows from "./fixtures/python-aead.json";
import * as portable from "../src/bytes/aead.js";

test.each(rows)("opens peer packet for $profile", async row => {
  const [key, packet, aad] = [row.key, row.packet, row.aad].map(s => decodeBytes(s, "hex"));
  expect(encodeBytes(await decrypt(row.profile, key, packet, aad), "hex")).toBe(row.message);
});

test.each(["AES-256-GCM", "ChaCha20-Poly1305", "XChaCha20-Poly1305"])(
  "%s authenticates exact byte views and snapshots inputs", async profile => {
    const writer = generateKey(profile);
    const key = profile === "ChaCha20-Poly1305" ? writer.exportKey() : writer;
    expect(key.length).toBe(32);
    const originalKey = key.slice();
    const message = Uint8Array.of(7, 0, 255, 7);
    const aad = Uint8Array.of(99);
    const seal = encrypt(profile, writer, new DataView(message.buffer, 1, 2), aad);
    key.fill(0); message.fill(0); aad.fill(0);
    const packet = await seal;
    const prefix = profile === "XChaCha20-Poly1305" ? 24 : 12;
    expect(packet.length).toBe(prefix + 2 + 16);
    const context = Uint8Array.of(99);
    for (const index of [0, prefix, packet.length - 1]) {
      const changed = packet.slice();
      changed[index] ^= 1;
      await expect(decrypt(profile, originalKey, changed, context)).rejects.toThrow();
    }
    await expect(decrypt(profile, key, packet, context)).rejects.toThrow();
    await expect(decrypt(profile, originalKey, packet, aad)).rejects.toThrow();
    await expect(decrypt(profile, originalKey, packet.subarray(0, prefix + 15))).rejects.toThrow(/Truncated/);
    await expect(encrypt(profile, key.subarray(1), message)).rejects.toThrow(/32-byte|sender/);
    const open = decrypt(profile, originalKey, packet, context);
    packet.fill(0); context.fill(0); originalKey.fill(0);
    expect(Array.from(await open)).toEqual([0, 255]);
    const empty = new Uint8Array();
    const reader = profile === "ChaCha20-Poly1305" ? writer.exportKey() : writer;
    expect(await decrypt(profile, reader, await encrypt(profile, writer, empty))).toHaveLength(0);
  }
);

test("rejects unknown profiles and non-binary inputs", async () => {
  expect(() => generateKey("__proto__")).toThrow(/profile/);
  await expect(encrypt("unknown", null, null)).rejects.toThrow(/profile/);
  await expect(encrypt("AES-256-GCM", new Uint8Array(32), "hello")).rejects.toThrow();
});

test("key generation requires entropy and all profiles can open packets without Web Crypto", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  try {
    Object.defineProperty(globalThis, "crypto", { configurable: true, value: undefined });
    for (const row of rows.filter(row => row.message.length > 0)) {
      const [key, packet, aad] = [row.key, row.packet, row.aad].map(s => decodeBytes(s, "hex"));
      expect(() => portable.generateKey(row.profile)).toThrow(/Secure random/);
      await expect(portable.encrypt(row.profile, key, aad)).rejects.toThrow(
        row.profile === "ChaCha20-Poly1305" ? /sender/ : /Secure random/
      );
      const result = portable.decrypt(row.profile, key, packet, aad);
      expect(encodeBytes(await result, "hex")).toBe(row.message);
    }
  } finally { Object.defineProperty(globalThis, "crypto", descriptor); }
});

test("concurrent IETF packets reserve sequential nonces under a fresh sender key", async () => {
  const sender = generateKey("ChaCha20-Poly1305");
  const data = Uint8Array.of(1);
  sender.exportKey().fill(0);
  const packets = await Promise.all(Array.from({length: 32}, () => encrypt("ChaCha20-Poly1305", sender, data)));
  packets.forEach((packet, i) => {
    expect(Array.from(packet.subarray(0, 11))).toEqual(Array(11).fill(0));
    expect(packet[11]).toBe(i);
  });
  await expect(encrypt("ChaCha20-Poly1305", sender.exportKey(), data)).rejects.toThrow(/sender/);
  expect(Array.from(await decrypt("ChaCha20-Poly1305", sender.exportKey(), packets[31]))).toEqual([1]);
});

test.each([128, 256])("prepared AES-%i keys interoperate and import once per handle", async bits => {
  const profile = "AES-" + bits + "-GCM";
  const host = require("node:crypto").webcrypto;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  for (const useHost of [true, false]) {
    const spy = jest.spyOn(host.subtle, "importKey");
    try {
      Object.defineProperty(globalThis, "crypto", { configurable: true, value: {
        subtle: useHost ? host.subtle : undefined,
        getRandomValues: host.getRandomValues.bind(host),
      }});
      const key = generateKey(profile);
      const owned = new Uint8Array(key.length + 2);
      owned.set(key, 1);
      const pending = portable.prepareAesGcmKey(profile, new DataView(owned.buffer, 1, key.length));
      owned.fill(0);
      const handle = await pending;
      const aad = Uint8Array.of(123);
      for (const size of [0, 1, 15, 16, 17, 127]) {
        const msg = Uint8Array.from({length: size}, (_, i) => i);
        const packet = await handle.encrypt(msg, aad);
        expect(Array.from(await handle.decrypt(packet, aad))).toEqual(Array.from(msg));
        const buffer = await handle.decryptBuffer(packet, aad);
        expect(buffer.byteLength).toBe(size);
        expect(Array.from(new Uint8Array(buffer))).toEqual(Array.from(msg));
        await expect(handle.decryptBuffer(packet.slice(0, 3), aad)).rejects.toThrow(/Truncated/);
        const decipher = require("node:crypto").createDecipheriv("aes-" + bits + "-gcm", key, packet.slice(0, 12));
        decipher.setAAD(aad);
        decipher.setAuthTag(packet.slice(-16));
        expect(Buffer.concat([decipher.update(packet.slice(12, -16)), decipher.final()])).toEqual(Buffer.from(msg));
        await expect(handle.decrypt(packet, Uint8Array.of(124))).rejects.toThrow();
      }
      const msg = Uint8Array.of(1, 2);
      const packets = await Promise.all([handle.encrypt(msg), handle.encrypt(msg)]);
      expect(packets[0].slice(0, 12)).not.toEqual(packets[1].slice(0, 12));
      if (useHost) {
        const decryptSpy = jest.spyOn(host.subtle, "decrypt");
        try {
          const direct = handle.decryptBuffer(packets[1]);
          expect(direct).toBe(decryptSpy.mock.results[0].value);
          expect(Array.from(new Uint8Array(await direct))).toEqual([1, 2]);
          expect(spy.mock.calls[0].slice(3)).toEqual([false, ["encrypt", "decrypt"]]);
        } finally { decryptSpy.mockRestore(); }
      }
      const inFlight = handle.decrypt(packets[0]);
      packets[0].fill(0);
      handle.close();
      handle.close();
      expect(Array.from(await inFlight)).toEqual([1, 2]);
      await expect(handle.decrypt(packets[1])).rejects.toThrow(/closed/);
      await expect(handle.encrypt(msg)).rejects.toThrow(/closed/);
      await expect(handle.decryptBuffer(packets[1])).rejects.toThrow(/closed/);
      expect(spy).toHaveBeenCalledTimes(useHost ? 1 : 0);
    } finally {
      spy.mockRestore();
      Object.defineProperty(globalThis, "crypto", descriptor);
    }
  }
});
test("prepared AES key validates the profile and key size", async () => {
  await expect(portable.prepareAesGcmKey("XChaCha20-Poly1305", new Uint8Array(32))).rejects.toThrow(/profile/);
  await expect(portable.prepareAesGcmKey("AES-128-GCM", new Uint8Array(32))).rejects.toThrow(/length/);
});
