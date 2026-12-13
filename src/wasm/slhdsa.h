// FIPS 205 SLH-DSA-SHAKE-128s, n=16, h=63, d=7, a=12, k=14, lg(w)=4.
enum { SN = 16, WOTS = 35, XMSS_H = 9, FORS_H = 12, FORS_K = 14, SSIG = 7856 };
typedef struct {
  byte v[32];
} address;
static void addr_word(address *a, int word, u32 n) {
  byte *p = a->v + 4 * word;
  p[0] = n >> 24;
  p[1] = n >> 16;
  p[2] = n >> 8;
  p[3] = n;
}
static address sl_addr(int layer, u64 tree, int type, int keypair) {
  address a = {{0}};
  addr_word(&a, 0, layer);
  addr_word(&a, 2, tree >> 32);
  addr_word(&a, 3, tree);
  addr_word(&a, 4, type);
  addr_word(&a, 5, keypair);
  return a;
}
static void sl_hash(byte out[SN], const byte pk[SN], address a, const byte *in, u32 len) {
  // All calls hash a single rate block or a short sequence and squeeze n bytes.
  sponge s = {.rate = 136};
  absorb_bytes(&s, pk, SN);
  absorb_bytes(&s, a.v, 32);
  absorb_bytes(&s, in, len);
  pad(&s, 31);
  squeeze_bytes(&s, out, SN);
}
static void sl_msg(byte *out, int n, const byte *first, int firstlen, const byte *next, int nextlen,
                   const byte *ctx, u32 ctxlen, const byte *msg, u32 msglen) {
  sponge s = {.rate = 136};
  byte prefix[2] = {0, (byte)ctxlen};
  absorb_bytes(&s, first, firstlen);
  absorb_bytes(&s, next, nextlen);
  absorb_bytes(&s, prefix, 2);
  absorb_bytes(&s, ctx, ctxlen);
  absorb_bytes(&s, msg, msglen);
  pad(&s, 31);
  squeeze_bytes(&s, out, n);
}
static void w_digits(byte digits[WOTS], const byte msg[SN]) {
  int sum = 0;
  for (int i = 0; i < 32; i++) {
    digits[i] = (msg[i / 2] >> (i % 2 ? 0 : 4)) & 15;
    sum += 15 - digits[i];
  }
  digits[32] = sum >> 8;
  digits[33] = (sum >> 4) & 15;
  digits[34] = sum & 15;
}
static void wots(byte leaf[SN], const byte *sk, const byte *pk, int layer, u64 tree, int index,
                 const byte *digits, byte *sig) {
  byte chains[WOTS * SN];
  address chain = sl_addr(layer, tree, 0, index), prf = sl_addr(layer, tree, 5, index);
  for (int j = 0; j < WOTS; j++) {
    byte *v = chains + j * SN;
    addr_word(&chain, 6, j);
    addr_word(&prf, 6, j);
    int start = 0;
    if (sk) {
      sl_hash(v, pk, prf, sk, SN);
    } else {
      start = digits[j];
      memcpy(v, sig + j * SN, SN);
    }
    for (int step = start; step < 15; step++) {
      if (sk && sig && digits[j] == step)
        memcpy(sig + j * SN, v, SN);
      addr_word(&chain, 7, step);
      sl_hash(v, pk, chain, v, SN);
    }
    if (sk && sig && digits[j] == 15)
      memcpy(sig + j * SN, v, SN);
  }
  sl_hash(leaf, pk, sl_addr(layer, tree, 1, index), chains, sizeof(chains));
}
static void merkle_parent(byte out[SN], const byte left[SN], const byte right[SN], const byte *pk, address a,
                          int height, u32 index) {
  byte pair[2 * SN];
  memcpy(pair, left, SN);
  memcpy(pair + SN, right, SN);
  addr_word(&a, 6, height);
  addr_word(&a, 7, index);
  sl_hash(out, pk, a, pair, sizeof(pair));
}
// Builds an XMSS or FORS tree in O(height) live nodes, recording siblings of the selected leaf.
static void sl_tree(byte root[SN], const byte *sk, const byte *pk, int layer, u64 tree, int keypair, int fors,
                    int tree_number, int target, const byte *digits, byte *sig) {
  int height = fors ? FORS_H : XMSS_H, base = tree_number << height;
  byte levels[FORS_H + 1][SN], node[SN], secret[SN];
  address nodes = sl_addr(layer, tree, fors ? 3 : 2, fors ? keypair : 0),
          prf = sl_addr(layer, tree, 6, keypair);
  for (int j = 0; j < (1 << height); j++) {
    int index = base + j;
    if (fors) {
      address a = nodes;
      addr_word(&a, 7, index);
      addr_word(&prf, 7, index);
      sl_hash(secret, pk, prf, sk, SN);
      sl_hash(node, pk, a, secret, SN);
      if (j == target)
        memcpy(sig, secret, SN);
    } else {
      wots(node, sk, pk, layer, tree, j, digits, j == target ? sig : 0);
    }
    int h = 0;
    while (1) {
      if (sig && h < height && ((target >> h) ^ 1) == (j >> h))
        memcpy(sig + (fors ? 1 : WOTS) * SN + h * SN, node, SN);
      if (!((j >> h) & 1))
        break;
      h++;
      merkle_parent(node, levels[h - 1], node, pk, nodes, h, index >> h);
    }
    memcpy(levels[h], node, SN);
  }
  memcpy(root, levels[height], SN);
}
static void sl_path(byte node[SN], const byte *auth, const byte pk[SN], address a, int height, int index) {
  for (int h = 0; h < height; h++, index >>= 1) {
    const byte *sibling = auth + h * SN;
    if (index & 1)
      merkle_parent(node, sibling, node, pk, a, h + 1, index >> 1);
    else
      merkle_parent(node, node, sibling, pk, a, h + 1, index >> 1);
  }
}
void slh_keygen(void) {
  byte *seed = pq_io(), *pk = seed + 48, *sk = pk + 32;
  memcpy(sk, seed, 48);
  memcpy(pk, seed + 32, SN);
  sl_tree(pk + SN, sk, pk, 6, 0, 0, 0, 0, -1, 0, 0);
  memcpy(sk + 48, pk + SN, SN);
}
static int sl_fors_leaf(const byte digest[30], int j) {
  int offset = 12 * j, word = (digest[offset / 8] << 8) | digest[offset / 8 + 1];
  return (word >> (4 - offset % 8)) & 4095;
}
static u64 sl_tree_index(const byte digest[30]) {
  u64 t = 0;
  for (int i = 21; i < 28; i++)
    t = (t << 8) | digest[i];
  return t & ((1ULL << 54) - 1);
}
static void sl_run(const byte *sk, const byte pk[32], byte *sig, const byte digest[30], byte root[SN]) {
  u64 tree = sl_tree_index(digest);
  int leaf = ((digest[28] << 8) | digest[29]) & 511;
  byte roots[FORS_K * SN];
  sig += SN;
  for (int j = 0; j < FORS_K; j++, sig += (FORS_H + 1) * SN) {
    int target = sl_fors_leaf(digest, j), index = (j << FORS_H) + target;
    byte *r = roots + SN * j;
    if (sk)
      sl_tree(r, sk, pk, 0, tree, leaf, 1, j, target, 0, sig);
    else {
      address a = sl_addr(0, tree, 3, leaf);
      addr_word(&a, 7, index);
      sl_hash(r, pk, a, sig, SN);
      sl_path(r, sig + SN, pk, a, FORS_H, index);
    }
  }
  sl_hash(root, pk, sl_addr(0, tree, 4, leaf), roots, sizeof(roots));
  for (int layer = 0; layer < 7; layer++, sig += (WOTS + XMSS_H) * SN) {
    byte digits[WOTS];
    w_digits(digits, root);
    if (sk)
      sl_tree(root, sk, pk, layer, tree, 0, 0, 0, leaf, digits, sig);
    else {
      wots(root, 0, pk, layer, tree, leaf, digits, sig);
      sl_path(root, sig + WOTS * SN, pk, sl_addr(layer, tree, 2, 0), XMSS_H, leaf);
    }
    leaf = tree & 511;
    tree >>= 9;
  }
}
void slh_sign(u32 ctxlen, u32 msglen) {
  byte *sk = pq_io(), *rnd = sk + 64, *ctx = rnd + SN, *msg = ctx + ctxlen, *sig = msg + msglen;
  byte digest[30], root[SN];
  sl_msg(sig, SN, sk + SN, SN, rnd, SN, ctx, ctxlen, msg, msglen);
  sl_msg(digest, 30, sig, SN, sk + 32, 32, ctx, ctxlen, msg, msglen);
  sl_run(sk, sk + 32, sig, digest, root);
}
void slh_verify(u32 ctxlen, u32 msglen) {
  byte *pk = pq_io(), *sig = pk + 32, *ctx = sig + SSIG, *msg = ctx + ctxlen, *result = msg + msglen;
  byte digest[30], root[SN];
  sl_msg(digest, 30, sig, SN, pk, 32, ctx, ctxlen, msg, msglen);
  sl_run(0, pk, sig, digest, root);
  u32 diff = 0;
  for (int i = 0; i < SN; i++)
    diff |= root[i] ^ pk[SN + i];
  *result = diff == 0;
}
