"""Generate public AEAD packets or open packets from a JS consumer. Requires pycryptodome."""
import json
import sys
from Crypto.Cipher import AES, ChaCha20_Poly1305


def cipher_for(profile, key, nonce):
    if profile == "AES-256-GCM":
        return AES.new(key, AES.MODE_GCM, nonce=nonce, mac_len=16)
    if profile in ("ChaCha20-Poly1305", "XChaCha20-Poly1305"):
        return ChaCha20_Poly1305.new(key=key, nonce=nonce)
    raise ValueError(profile)


def nonce_size(profile):
    return 24 if profile == "XChaCha20-Poly1305" else 12


def fixtures():
    rows = []
    for i, profile in enumerate(("AES-256-GCM", "ChaCha20-Poly1305", "XChaCha20-Poly1305")):
        key = bytes(range(i, i + 32))
        inputs = [(b"", b""), (b"", b"context"),
                  ("hello 🌍".encode() + bytes(range(256)), b"record\x00v1")]
        for n in (1, 15, 16, 17, 63, 64, 65, 127, 128, 129):
            inputs.append((bytes([255]) * n, bytes(range(130 - n))))
        for j, (message, aad) in enumerate(inputs):
            nonce = bytes(range(j, j + nonce_size(profile)))
            cipher = cipher_for(profile, key, nonce)
            cipher.update(aad)
            sealed, tag = cipher.encrypt_and_digest(message)
            rows.append(dict(profile=profile, key=key.hex(), aad=aad.hex(),
                             message=message.hex(), packet=(nonce + sealed + tag).hex()))
    return rows


if len(sys.argv) == 1:
    print(json.dumps(fixtures(), indent=2))
else:
    with open(sys.argv[1], encoding="utf-8") as source:
        rows = json.load(source)
    if len(rows) != len(fixtures()):
        raise ValueError("unexpected peer vector count")
    for row, expected in zip(rows, fixtures()):
        if any(row[field] != expected[field] for field in ("profile", "message", "aad")):
            raise ValueError("peer inputs differ")
        packet = bytes.fromhex(row["packet"])
        prefix = nonce_size(row["profile"])
        cipher = cipher_for(row["profile"], bytes.fromhex(row["key"]), packet[:prefix])
        cipher.update(bytes.fromhex(row["aad"]))
        if cipher.decrypt_and_verify(packet[prefix:-16], packet[-16:]) != bytes.fromhex(row["message"]):
            raise ValueError("peer plaintext differs")
