# Compatibility and migration

[react-hash](../README.md) · [React hooks](hooks.md) · [Core API](core.md)

## Release support

The 1.1.x line has long-term support (LTS). Version 1.0.0 remains supported. The 0.x releases are deprecated but remain installable. When upgrading from 0.x, [supply a secret to `useHmac`](#migration-guide).

## React versions

Version 1.1.1 expands the optional React peer range to React 16.13.0 through 16.x, 17.x, 18.x, and 19.x. The hook API is unchanged. Versions 1.0.0 and 1.1.0 declare React 18.2 or later in 18.x, or React 19.x.

Earlier React 16 releases with hooks can fail when Node.js loads React's named exports directly. Use `react-hash/core` for functions without React.

## Breaking changes from 0.1.1 to 1.0.0

Version 1.0.0 retains `JSHash`, `JSHmac`, `CONSTANTS`, `useHash`, and `useHmac`. Existing `JSHash` and `JSHmac` calls with supported 0.1.1 algorithms still return the same lowercase hex digests.

| Area | 0.1.1 | 1.0.0 |
| --- | --- | --- |
| HMAC secret | `useHmac()` used the built-in key `"SecretKey"`. | The tag stays `undefined` until you pass a secret or call `setSecret`. |
| Digest updates | Both hooks displayed the previous digest during recalculation and could retain it after an error. | The digest is `undefined` until the current inputs produce a result. |
| Hook types | Declarations typed the digest as `string` and setters as returning `Promise<void>`. | Digests are `string \| undefined`. Setters return `void`, as they already did at runtime in 0.1.1. |
| React installation | React 18.2 was a required peer and could be installed automatically. | React became an optional peer. Apps using the root or hook imports must install React. |
| Legacy randomness | `WordArray.random(n)` used `Math.random()`. | Positive lengths require a secure random source. Invalid byte lengths throw `RangeError`. |
| Source builds | Git checkouts could run directly from source. | A checkout needs generated files in `dist/`. The npm tarball includes them. |

## Migration guide

1. **Choose your import.** In a React app, declare a supported React version in your app’s dependencies and keep importing hooks from `react-hash`. In a script or server that only uses functions, change the import to `import { JSHash, JSHmac } from "react-hash/core"`.
2. **Supply an HMAC key.** Pass it as the third argument to `useHmac`, or call the returned `setSecret` when the key becomes available. To reproduce a historical tag, use its original algorithm and key. Anyone can reproduce tags made with the old public default. Recompute those from trusted data with a private key before relying on them for authentication.
3. **Read the result on render.** Remove `.then(...)` or `await` from setter calls. Handle `undefined` before displaying or submitting a digest. The tuple order is still `[digest, setAlgorithm, setMessage]`, with `setSecret` fourth for HMAC.

```jsx
import { useHmac } from "react-hash";

function MessageTag({ initialSecret }) {
  const [tag, , setMessage] = useHmac("HmacSHA256", "", initialSecret);
  return (
    <label>
      Message <input onChange={event => setMessage(event.target.value)} />
      <output>{tag ?? "Waiting for tag…"}</output>
    </label>
  );
}
```

## Older runtimes and toolchains

- If you call `WordArray.random(n)`, pass a nonnegative integer byte count and provide host-backed `crypto.getRandomValues` for positive lengths.
- If you consume a raw checkout with install scripts disabled, install development dependencies and run `npm run build`. Normal Git installs run the `prepare` script.
- If you type-check dependency declarations, use TypeScript with the built-in `Awaited` type (4.5+) and include `ES2018.AsyncIterable` or a later aggregate library in `tsconfig.json`. If your JavaScript target cannot parse optional chaining, include `react-hash` in your transpilation step.

## crypto-react and legacy imports

When migrating from `crypto-react`, install `react-hash` and change the import below. Existing `hash` and `hmac` calls keep their arguments and encoders. The old config-object hooks need a separate migration. Use [reactive hooks](hooks.md#hash-text-as-it-changes) for text changes or `useCryptoReactHash` and `useCryptoReactHmac` for actions with legacy algorithm functions.

```js
import { hash, hmac, HashAlgorithms, HmacAlgorithms, Encoders } from "react-hash/crypto-react";

await hash("hello", HashAlgorithms.SHA3, Encoders.Base64);
await hmac("hello", "secret", HmacAlgorithms.HmacSHA3, Encoders.hex);
```

Encoders are `hex`, `Base64`, `latin1`, `utf8` and `utf16`. Algorithm functions also accept legacy WordArrays. Existing imports from `react-hash/index`, `react-hash/Constants` and `react-hash/src/Hash/lib` remain available.

```js
import { JSHash } from "react-hash/core";
import constants from "react-hash/Constants";
import lib from "react-hash/src/Hash/lib";

const words = lib.enc.Utf8.parse("hello");
await JSHash(words, constants.HashAlgorithms.sha256);
```

## Agent skill

Run `npx skills add Drazail/react-hash --skill react-hash` for project discovery, or point your agent at `node_modules/react-hash/.agents/skills/react-hash/SKILL.md`. To install the skill in your project, copy the entire `react-hash` skill directory into your project's `.agents/skills/`. [Read the skill](../.agents/skills/react-hash/SKILL.md).
