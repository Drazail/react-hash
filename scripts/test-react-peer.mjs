// Run in an isolated consumer with the packed library and matching React renderer.
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { createRequire } from "node:module";
import React from "react";
import renderer from "react-test-renderer";
import { JSHash, useCryptoAction, useHash, useHmac } from "react-hash";
import { useSha256 } from "react-hash/hooks/sha256";

const require = createRequire(import.meta.url);
assert.equal(require("react/package.json").version, process.argv[2]);
assert.equal(require("react-test-renderer/package.json").version, process.argv[2]);
assert.equal(typeof require("react-hash").useHash, "function");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let digest, mac, bytes, action, root;
function Probe() {
  digest = useHash("SHA-256", "abc");
  mac = useHmac("HmacSHA256", "abc", "key");
  bytes = useSha256(Buffer.from("abc"));
  action = useCryptoAction(JSHash);
  return null;
}

await renderer.act(async () => { root = renderer.create(React.createElement(Probe)); });
try {
  const run = action[0];
  for (const message of ["abc", "updated"]) {
    if (message !== "abc") {
      await renderer.act(async () => {
        digest[2](message);
        mac[2](message);
        bytes[1](Buffer.from(message));
      });
    }
    const expected = createHash("sha256").update(message).digest("hex");
    assert.equal(digest[0], expected);
    assert.equal(mac[0], createHmac("sha256", "key").update(message).digest("hex"));
    assert.equal(Buffer.from(bytes[0]).toString("hex"), expected);
    assert.equal(action[0], run);
    await renderer.act(async () => { assert.equal(await run(message, "SHA-256"), expected); });
    assert.deepEqual(action.slice(1), [false, null]);
  }
} finally {
  await renderer.act(async () => { root.unmount(); });
}
console.log(`React ${process.argv[2]} hook checks passed`);
