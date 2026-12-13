// Run from a consumer of the packed package. Send stdout to python-aead-vectors.py.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { encrypt, decrypt, generateKey } = require("react-hash/aead");

async function exchange(rows) {
  for (const row of rows) {
    const [key, packet, message, aad] = ["key", "packet", "message", "aad"].map(
      field => Buffer.from(row[field], "hex")
    );
    assert.deepEqual(Buffer.from(await decrypt(row.profile, key, packet, aad)), message);
    const writer = generateKey(row.profile);
    const reader = row.profile === "ChaCha20-Poly1305" ? writer.exportKey() : writer;
    row.key = Buffer.from(reader).toString("hex");
    row.packet = Buffer.from(await encrypt(row.profile, writer, message, aad)).toString("hex");
  }
  process.stdout.write(JSON.stringify(rows));
}
exchange(JSON.parse(readFileSync(process.argv[2], "utf8"))).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
