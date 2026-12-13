"""Write public HMAC fixtures; optionally check a JS-produced copy with --verify PATH."""
import hmac
import json
import sys

vectors = []
for name in ("md5", "sha1", "sha224", "sha256", "sha384", "sha512"):
    for message, key in [(b"", b""), (bytes(range(256)), bytes(range(200)))]:
        tag = hmac.digest(key, message, name)
        vectors.append(dict(algorithm="Hmac" + name.upper(), message=message.hex(),
                            key=key.hex(), tag=tag.hex()))

if len(sys.argv) == 3 and sys.argv[1] == "--verify":
    with open(sys.argv[2], encoding="utf-8") as file:
        supplied = json.load(file)["vectors"]
    if len(supplied) != len(vectors):
        raise ValueError("wrong vector count")
    for actual, expected in zip(supplied, vectors):
        if any(actual[k] != expected[k] for k in ("algorithm", "message", "key")):
            raise ValueError("vector inputs differ")
        if not hmac.compare_digest(bytes.fromhex(actual["tag"]), bytes.fromhex(expected["tag"])):
            raise ValueError("tag mismatch")
else:
    print(json.dumps({"producer": "Python stdlib hmac.digest", "vectors": vectors}, indent=2))
