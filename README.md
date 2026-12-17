# react-hash

[![Install react-hash on skills.sh](https://skills.sh/b/drazail/react-hash)](https://skills.sh/drazail/react-hash/react-hash)

React hooks for hashing, authentication, encryption, and digital signatures. The same functions run without React through a dependency-free JavaScript core.

[Documentation](https://react-hash.docs7.io/) · [Quickstart](https://react-hash.docs7.io/quickstart) · [Coding agents](https://react-hash.docs7.io/agents) · [Context7](https://context7.com/drazail/react-hash)

## Installation

```sh
npm install react-hash
```

All 1.x releases remain supported. To install the 1.1.x long-term support (LTS) release, run `npm install react-hash@lts`. If you're upgrading from 0.x, read the [migration guide](docs/compatibility.md#migration-guide) first.

Starting with 1.1.1, the root and hook imports support React 16.13.0 through 16.x, 17.x, 18.x, and 19.x. You can use `react-hash/core` without React.

## Coding agents

Install the [react-hash skill](.agents/skills/react-hash/SKILL.md) in your project with the [skills CLI](https://skills.sh/docs).

```sh
npx skills add Drazail/react-hash --skill react-hash
```

To discover skills from installed npm packages, run `npx skills sync --dry-run` in your project. Run `npx skills sync` to install your selection.

See [common tasks](docs/recipes.md), the [documentation index](llms.txt) or the [full text for agents](llms-full.txt).

## Quick start

```jsx
import { useHash } from "react-hash";

function HashText() {
  const [digest, , setMessage] = useHash("SHA-256", "");
  return (
    <label>
      Message <input onChange={event => setMessage(event.target.value)} />
      <output>{digest ?? "Computing…"}</output>
    </label>
  );
}
```

`useHash` returns the current hex digest, an algorithm setter, and a message setter. The digest is `undefined` while the current input is being hashed.

### Without React

```js
import { JSHash } from "react-hash/core";

const digest = await JSHash("abc", "SHA-256");
// ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
```

## Documentation

- [React hooks](docs/hooks.md) — reactive digests and actions for signing, encryption, and verification.
- [Algorithm imports](docs/algorithms.md) — individual functions and their matching hooks.
- [Core API](docs/core.md) — bytes, hashes, HMAC, streams, key derivation, and passwords.
- [Encryption](docs/encryption.md) — authenticated packets, key wrapping, and streams.
- [Public keys](docs/public-keys.md) — signatures, key agreement, RSA, post-quantum algorithms, and HPKE.
- [Native digest streams](src/native/README.md) — C and C++ integration.
- [Compatibility and migration](docs/compatibility.md) — upgrading from 0.1.1 and using legacy imports.

## Contributing

See the [contributing guide](https://github.com/Drazail/react-hash/blob/main/CONTRIBUTING.md), [code of conduct](https://github.com/Drazail/react-hash/blob/main/CODE_OF_CONDUCT.md), and [agent skill](.agents/skills/react-hash/SKILL.md).

## License

[Apache-2.0](LICENSE)
