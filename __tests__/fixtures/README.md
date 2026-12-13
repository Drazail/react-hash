# Interoperability fixtures

The AEAD fixture uses PyCryptodome 3.23.0 and synthetic keys. Generate it with `python3 scripts/python-aead-vectors.py > __tests__/fixtures/python-aead.json`. To verify both directions, copy `scripts/test-aead-peer.cjs` into a consumer of the packed package, run `node test-aead-peer.cjs PATH_TO_FIXTURE > js-packets.json`, then run `python3 scripts/python-aead-vectors.py js-packets.json`. The peer authenticates every packet and checks each plaintext.

All messages and keys are synthetic. Run the commands from a built react-hash checkout with its development dependencies installed.

* `crypto-react.json` records the public results and exceptions of crypto-react 0.2.0 at `c45d15e17bb5b95359985c2ebda0f75a6779cac3` with crypto-js 4.1.1. Install that exact dependency in an isolated copy of crypto-react, then run `node scripts/capture-crypto-react.cjs PATH_TO_COPY __tests__/fixtures/crypto-react.json`. The SHA3 name in this fixture denotes the old CryptoJS Keccak variant.
* `python-hmac.json` contains six HMAC algorithms with empty inputs and with a 256-byte binary message and a 200-byte key. Regenerate with `python3 scripts/python-hmac-vectors.py > __tests__/fixtures/python-hmac.json`. To check a consumer's results in the other direction, save the same vectors with consumer-generated hex tags and run `python3 scripts/python-hmac-vectors.py --verify PATH_TO_RESULTS`.
