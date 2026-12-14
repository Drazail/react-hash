"""Verify the public C ABI of a compiled react_hash shared library."""
import ctypes as c
import hashlib
import hmac
import sys
import unittest

lib = c.CDLL(sys.argv.pop(1))
lib.rh_open.restype = c.c_void_p
lib.rh_open.argtypes = [c.c_char_p, c.c_int64, c.c_char_p, c.c_size_t]
lib.rh_update.argtypes = [c.c_void_p, c.c_char_p, c.c_size_t]
lib.rh_finish.argtypes = [c.c_void_p, c.c_void_p, c.c_size_t]
lib.rh_close.argtypes = [c.c_void_p]
lib.rh_length.argtypes = [c.c_void_p]
lib.rh_length.restype = c.c_size_t

def digest(name, chunks, length=-1, key=None):
    ctx = lib.rh_open(name.encode(), length, key, len(key or b''))
    assert ctx, name
    try:
        for chunk in chunks:
            assert lib.rh_update(ctx, chunk, len(chunk))
        out = c.create_string_buffer(lib.rh_length(ctx))
        assert lib.rh_finish(ctx, out, len(out))
        assert not lib.rh_finish(ctx, out, len(out))
        return out.raw
    finally:
        lib.rh_close(ctx)

class StreamTests(unittest.TestCase):
    def test_profiles(self):
        chunks = [b'', bytes(range(251)), b'x'*65537, b'z'*129]
        msg = b''.join(chunks)
        for name in ['MD5','SHA-1','SHA-224','SHA-256','SHA-384','SHA-512','SHA-512/224','SHA-512/256',
                     'SHA3-224','SHA3-256','SHA3-384','SHA3-512','RIPEMD-160']:
            py = name.lower().replace('-', '').replace('/', '_')
            if name.startswith('SHA3-'): py=name.lower().replace('-','_')
            self.assertEqual(digest(name,chunks),hashlib.new(py,msg).digest(),name)
        for name in ['SHAKE128','SHAKE256']:
            for n in [0,1,167,65537]:
                ref = hashlib.new(name.lower().replace('shake','shake_'),msg).digest(n)
                self.assertEqual(digest(name,chunks,n),ref)
        for name in ['BLAKE2s','BLAKE2b']:
            for n in [1,17,32]:
                ref=getattr(hashlib,name.lower())(msg,digest_size=n).digest()
                self.assertEqual(digest(name,chunks,n),ref)
        self.assertEqual(digest('BLAKE3',[b'abc']).hex(),'6437b3ac38465133ffb63b75273a8db548c558465d79db03fd359c6cd5bd9d85')
        self.assertEqual(digest('keccak',[b'']).hex(),'0eab42de4c3ceb9235fc91acffe746b29c29a8c366b7c60e4e67c466f36a4304c00fa9caf9d87976ba469bcbe06713b435f091ef2769fb160cdab33d3670680e')
        for name,py in [('HmacMD5','md5'),('HmacSHA1','sha1'),('HmacSHA224','sha224'),('HmacSHA256','sha256'),
                        ('HmacSHA384','sha384'),('HmacSHA512','sha512'),('HmacRIPEMD160','ripemd160'),
                        ('HMAC-SHA3-256','sha3_256'),('HMAC-SHA3-512','sha3_512')]:
            for key in [b'',b'key',b'x'*200]:
                self.assertEqual(digest(name,chunks,key=key),hmac.digest(key,msg,py),name)
    def test_interleaved(self):
        def chunks():
            yield b'a'
            self.assertEqual(digest('SHA-256',[b'other']),hashlib.sha256(b'other').digest())
            yield b'bc'
        self.assertEqual(digest('SHA-256',chunks()),hashlib.sha256(b'abc').digest())
    def test_invalid(self):
        for name,n in [('BLAKE2s',33),('BLAKE2b',0),('SHAKE256',-1),('SHA-256',1),('unknown',-1)]:
            self.assertFalse(lib.rh_open(name.encode(),n,None,0))
    def test_large_counter(self):
        block = bytes(1024*1024)
        ref = hashlib.sha256()
        def chunks():
            for _ in range(4097):
                ref.update(block)
                yield block
        self.assertEqual(digest('SHA-256',chunks()),ref.digest())

if __name__ == '__main__':
    unittest.main()
