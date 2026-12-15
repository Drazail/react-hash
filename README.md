# react-hash

React hooks for hashing, authentication, encryption, and digital signatures. The same functions run without React through a dependency-free JavaScript core.

## Installation

```sh
npm install react-hash
```

Hooks require React 18.2 or later in the 18.x line, or React 19.x. React is optional for the core.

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
