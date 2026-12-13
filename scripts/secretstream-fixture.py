"""Generate a reproducible receive fixture with the installed libsodium library."""
import ctypes
import ctypes.util
import json

sodium = ctypes.CDLL(ctypes.util.find_library("sodium"))
sodium.sodium_init()
api = "crypto_secretstream_xchacha20poly1305_"
state = ctypes.create_string_buffer(getattr(sodium, api + "statebytes")())
key = bytes(range(32))
header = bytes(range(24))
# A fixed header is appropriate only for this fixture. init_pull derives the
# same state as init_push from this header and key.
assert getattr(sodium, api + "init_pull")(state, header, key) == 0
records = []
for i, size in enumerate([0, 1, 15, 16, 17, 32, 67]):
    message = bytes(range(size))
    aad = bytes(range(i))
    tag = [0, 1, 0, 2, 0, 0, 3][i]
    packet = ctypes.create_string_buffer(size + 17)
    assert getattr(sodium, api + "push")(state, packet, None, message, ctypes.c_ulonglong(size),
        aad, ctypes.c_ulonglong(len(aad)), tag) == 0
    records.append(dict(message=message.hex(), aad=aad.hex(), tag=tag, packet=packet.raw.hex()))
print(json.dumps(dict(key=key.hex(), header=header.hex(), records=records), indent=2))
