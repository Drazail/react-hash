// Generated from digests.c with scripts/build-digests.cjs.
export function create() {

  var bufferView;
  var base64ReverseLookup = new Uint8Array(123/*'z'+1*/);
  for (var i = 25; i >= 0; --i) {
    base64ReverseLookup[48+i] = 52+i; // '0-9'
    base64ReverseLookup[65+i] = i; // 'A-Z'
    base64ReverseLookup[97+i] = 26+i; // 'a-z'
  }
  base64ReverseLookup[43] = 62; // '+'
  base64ReverseLookup[47] = 63; // '/'
  /** @noinline Inlining this function would mean expanding the base64 string 4x times in the source code, which Closure seems to be happy to do. */
  function base64DecodeToExistingUint8Array(uint8Array, offset, b64) {
    var b1, b2, i = 0, j = offset, bLength = b64.length, end = offset + (bLength*3>>2) - (b64[bLength-2] == '=') - (b64[bLength-1] == '=');
    for (; i < bLength; i += 4) {
      b1 = base64ReverseLookup[b64.charCodeAt(i+1)];
      b2 = base64ReverseLookup[b64.charCodeAt(i+2)];
      uint8Array[j++] = base64ReverseLookup[b64.charCodeAt(i)] << 2 | b1 >> 4;
      if (j < end) uint8Array[j++] = b1 << 4 | b2 >> 2;
      if (j < end) uint8Array[j++] = b2 << 6 | base64ReverseLookup[b64.charCodeAt(i+3)];
    }
  }
function initActiveSegments(imports) {
  base64DecodeToExistingUint8Array(bufferView, 65536, "Z+YJaoWuZ7ty8248OvVPpX9SDlGMaAWbq9mDHxnN4FsAAQIDBAUGBwgJCgsMDQ4PDgoECAkPDQYBDAACCwcFAwsIDAAFAg8NCg4DBgcBCQQHCQMBDQwLDgIGBQoEAA8ICQAFBwIECg8OAQsMBggDDQIMBgoACwgDBA0HBQ8OAQkMBQEPDg0ECgAHBgMJAggLDQsHDgwBAwkFAA8ECAYCCgYPDgkLAwAIDAINBwEECgUKAggEBwYBBQ8LCQ4DDA0=");
}
function wasm2js_trap() { throw new Error('abort'); }

function asmFunc(imports) {
 var buffer = new ArrayBuffer(196608);
 var HEAP8 = new Int8Array(buffer);
 var HEAP16 = new Int16Array(buffer);
 var HEAP32 = new Int32Array(buffer);
 var HEAPU8 = new Uint8Array(buffer);
 var HEAPU16 = new Uint16Array(buffer);
 var HEAPU32 = new Uint32Array(buffer);
 var HEAPF32 = new Float32Array(buffer);
 var HEAPF64 = new Float64Array(buffer);
 var Math_imul = Math.imul;
 var Math_fround = Math.fround;
 var Math_abs = Math.abs;
 var Math_clz32 = Math.clz32;
 var Math_min = Math.min;
 var Math_max = Math.max;
 var Math_floor = Math.floor;
 var Math_ceil = Math.ceil;
 var Math_trunc = Math.trunc;
 var Math_sqrt = Math.sqrt;
 function $0($0_1, $1_1) {
  $0_1 = $0_1 | 0;
  $1_1 = $1_1 | 0;
  var $2_1 = 0;
  block : {
   if (($0_1 | 0) != 2) {
    break block
   }
   if ($1_1 - 33 >>> 0 < 4294967264) {
    break block
   }
   $0_1 = -2096;
   while (1) {
    $2_1 = $0_1 + 67824 | 0;
    HEAP32[$2_1 >> 2] = 0;
    HEAP32[$2_1 + 4 >> 2] = 0;
    $0_1 = $0_1 + 8 | 0;
    if ($0_1) {
     continue
    }
    break;
   };
   $0_1 = HEAP32[16385];
   HEAP32[16442] = HEAP32[16384];
   HEAP32[16443] = $0_1;
   HEAP32[16436] = $1_1;
   HEAP32[16432] = 2;
   HEAP32[16433] = 64;
   $0_1 = HEAP32[16387];
   HEAP32[16444] = HEAP32[16386];
   HEAP32[16445] = $0_1;
   $0_1 = HEAP32[16389];
   HEAP32[16446] = HEAP32[16388];
   HEAP32[16447] = $0_1;
   $0_1 = HEAP32[16391];
   HEAP32[16448] = HEAP32[16390];
   HEAP32[16449] = $0_1;
   HEAP32[16442] = $1_1 ^ 1795745383;
   return 67824;
  }
  wasm2js_trap();
 }
 
 function $1($0_1) {
  $0_1 = $0_1 | 0;
  var $1_1 = 0, $2_1 = 0, $3_1 = 0, $4_1 = 0, $5_1 = 0, $6 = 0, $7 = 0;
  block : {
   if ($0_1 >>> 0 > 65536) {
    break block
   }
   $1_1 = HEAP32[16433];
   if (!$1_1) {
    break block
   }
   if (HEAP32[16437]) {
    break block
   }
   $4_1 = HEAP32[16438] ^ -1;
   $2_1 = HEAP32[16434];
   $3_1 = $4_1 - $2_1 | 0;
   if ((HEAP32[16439] ^ -1) == ($2_1 >>> 0 > $4_1 >>> 0 | 0) & $0_1 >>> 0 > $3_1 >>> 0) {
    break block
   }
   $4_1 = 67824;
   block5 : {
    block1 : {
     if (!$0_1) {
      break block1
     }
     if (!$2_1) {
      break block1
     }
     $4_1 = $1_1 - $2_1 | 0;
     $4_1 = $0_1 >>> 0 > $4_1 >>> 0 ? $4_1 : $0_1;
     if (($1_1 | 0) != ($2_1 | 0)) {
      $3_1 = $4_1 & 3;
      $1_1 = 0;
      if ($4_1 - 1 >>> 0 >= 3) {
       $6 = $2_1 + 65728 | 0;
       $7 = $4_1 & 131068;
       while (1) {
        $5_1 = $1_1 + $6 | 0;
        HEAP8[$5_1 + 1864 | 0] = HEAPU8[$1_1 + 67824 | 0];
        HEAP8[$5_1 + 1865 | 0] = HEAPU8[$1_1 + 67825 | 0];
        HEAP8[$5_1 + 1866 | 0] = HEAPU8[$1_1 + 67826 | 0];
        HEAP8[$5_1 + 1867 | 0] = HEAPU8[$1_1 + 67827 | 0];
        $1_1 = $1_1 + 4 | 0;
        if (($7 | 0) != ($1_1 | 0)) {
         continue
        }
        break;
       };
      }
      if ($3_1) {
       $2_1 = $2_1 + 67592 | 0;
       while (1) {
        HEAP8[$1_1 + $2_1 | 0] = HEAPU8[$1_1 + 67824 | 0];
        $1_1 = $1_1 + 1 | 0;
        $3_1 = $3_1 - 1 | 0;
        if ($3_1) {
         continue
        }
        break;
       };
      }
      $1_1 = HEAP32[16434];
     }
     HEAP32[16434] = $1_1 + $4_1;
     $0_1 = $0_1 - $4_1 | 0;
     if (!$0_1) {
      break block5
     }
     $2_1 = HEAP32[16439];
     $1_1 = HEAP32[16438] - -64 | 0;
     $2_1 = $1_1 >>> 0 < 64 ? $2_1 + 1 | 0 : $2_1;
     $2(67592, $1_1, $2_1, 0);
     $2_1 = HEAP32[16439];
     $1_1 = HEAP32[16433];
     $3_1 = HEAP32[16438] + $1_1 | 0;
     $2_1 = $1_1 >>> 0 > $3_1 >>> 0 ? $2_1 + 1 | 0 : $2_1;
     HEAP32[16438] = $3_1;
     HEAP32[16439] = $2_1;
     HEAP32[16434] = 0;
     $4_1 = $4_1 + 67824 | 0;
    }
    if ($0_1 >>> 0 > $1_1 >>> 0) {
     $1_1 = HEAP32[16438];
     $2_1 = HEAP32[16439];
     while (1) {
      $1_1 = $1_1 - -64 | 0;
      $2_1 = $1_1 >>> 0 < 64 ? $2_1 + 1 | 0 : $2_1;
      $2($4_1, $1_1, $2_1, 0);
      $2_1 = HEAP32[16439];
      $3_1 = HEAP32[16433];
      $1_1 = HEAP32[16438] + $3_1 | 0;
      $2_1 = $3_1 >>> 0 > $1_1 >>> 0 ? $2_1 + 1 | 0 : $2_1;
      HEAP32[16438] = $1_1;
      HEAP32[16439] = $2_1;
      $4_1 = $4_1 + $3_1 | 0;
      $0_1 = $0_1 - $3_1 | 0;
      if ($3_1 >>> 0 < $0_1 >>> 0) {
       continue
      }
      break;
     };
    }
    if (!$0_1) {
     break block5
    }
    $2_1 = $0_1 & 3;
    $1_1 = 0;
    if ($0_1 >>> 0 >= 4) {
     $5_1 = $0_1 & -4;
     while (1) {
      $3_1 = $1_1 + $4_1 | 0;
      HEAP8[$1_1 + 67592 | 0] = HEAPU8[$3_1 | 0];
      HEAP8[$1_1 + 67593 | 0] = HEAPU8[$3_1 + 1 | 0];
      HEAP8[$1_1 + 67594 | 0] = HEAPU8[$3_1 + 2 | 0];
      HEAP8[$1_1 + 67595 | 0] = HEAPU8[$3_1 + 3 | 0];
      $1_1 = $1_1 + 4 | 0;
      if (($5_1 | 0) != ($1_1 | 0)) {
       continue
      }
      break;
     };
    }
    if ($2_1) {
     while (1) {
      HEAP8[$1_1 + 67592 | 0] = HEAPU8[$1_1 + $4_1 | 0];
      $1_1 = $1_1 + 1 | 0;
      $2_1 = $2_1 - 1 | 0;
      if ($2_1) {
       continue
      }
      break;
     }
    }
    HEAP32[16434] = $0_1;
   }
   return;
  }
  wasm2js_trap();
 }
 
 function $2($0_1, $1_1, $2_1, $3_1) {
  var $4_1 = 0, $5_1 = 0, $6 = 0, $7 = 0, $8 = 0, $9 = 0, $10 = 0, $11 = 0, $12 = 0, $13 = 0, $14 = 0, $15 = 0, $16 = 0, $17 = 0, $18 = 0, $19 = 0, $20 = 0, $21 = 0, $22 = 0, $23 = 0;
  $4_1 = $0_1 + 56 | 0;
  $7 = HEAPU8[$4_1 + 4 | 0] | HEAPU8[$4_1 + 5 | 0] << 8 | (HEAPU8[$4_1 + 6 | 0] << 16 | HEAPU8[$4_1 + 7 | 0] << 24);
  $6 = 65472;
  $5_1 = $6 + 56 | 0;
  HEAP32[$5_1 >> 2] = HEAPU8[$4_1 | 0] | HEAPU8[$4_1 + 1 | 0] << 8 | (HEAPU8[$4_1 + 2 | 0] << 16 | HEAPU8[$4_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 4 >> 2] = $7;
  $4_1 = $0_1 + 48 | 0;
  $7 = HEAPU8[$4_1 + 4 | 0] | HEAPU8[$4_1 + 5 | 0] << 8 | (HEAPU8[$4_1 + 6 | 0] << 16 | HEAPU8[$4_1 + 7 | 0] << 24);
  $5_1 = $6 + 48 | 0;
  HEAP32[$5_1 >> 2] = HEAPU8[$4_1 | 0] | HEAPU8[$4_1 + 1 | 0] << 8 | (HEAPU8[$4_1 + 2 | 0] << 16 | HEAPU8[$4_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 4 >> 2] = $7;
  $4_1 = $0_1 + 40 | 0;
  $7 = HEAPU8[$4_1 + 4 | 0] | HEAPU8[$4_1 + 5 | 0] << 8 | (HEAPU8[$4_1 + 6 | 0] << 16 | HEAPU8[$4_1 + 7 | 0] << 24);
  $5_1 = $6 + 40 | 0;
  HEAP32[$5_1 >> 2] = HEAPU8[$4_1 | 0] | HEAPU8[$4_1 + 1 | 0] << 8 | (HEAPU8[$4_1 + 2 | 0] << 16 | HEAPU8[$4_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 4 >> 2] = $7;
  $4_1 = $0_1 + 32 | 0;
  $7 = HEAPU8[$4_1 + 4 | 0] | HEAPU8[$4_1 + 5 | 0] << 8 | (HEAPU8[$4_1 + 6 | 0] << 16 | HEAPU8[$4_1 + 7 | 0] << 24);
  $5_1 = $6 + 32 | 0;
  HEAP32[$5_1 >> 2] = HEAPU8[$4_1 | 0] | HEAPU8[$4_1 + 1 | 0] << 8 | (HEAPU8[$4_1 + 2 | 0] << 16 | HEAPU8[$4_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 4 >> 2] = $7;
  $4_1 = $0_1 + 24 | 0;
  $7 = HEAPU8[$4_1 + 4 | 0] | HEAPU8[$4_1 + 5 | 0] << 8 | (HEAPU8[$4_1 + 6 | 0] << 16 | HEAPU8[$4_1 + 7 | 0] << 24);
  $5_1 = $6 + 24 | 0;
  HEAP32[$5_1 >> 2] = HEAPU8[$4_1 | 0] | HEAPU8[$4_1 + 1 | 0] << 8 | (HEAPU8[$4_1 + 2 | 0] << 16 | HEAPU8[$4_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 4 >> 2] = $7;
  $4_1 = $0_1 + 16 | 0;
  $7 = HEAPU8[$4_1 + 4 | 0] | HEAPU8[$4_1 + 5 | 0] << 8 | (HEAPU8[$4_1 + 6 | 0] << 16 | HEAPU8[$4_1 + 7 | 0] << 24);
  $5_1 = $6 + 16 | 0;
  HEAP32[$5_1 >> 2] = HEAPU8[$4_1 | 0] | HEAPU8[$4_1 + 1 | 0] << 8 | (HEAPU8[$4_1 + 2 | 0] << 16 | HEAPU8[$4_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 4 >> 2] = $7;
  $4_1 = HEAPU8[$0_1 + 4 | 0] | HEAPU8[$0_1 + 5 | 0] << 8 | (HEAPU8[$0_1 + 6 | 0] << 16 | HEAPU8[$0_1 + 7 | 0] << 24);
  HEAP32[$6 >> 2] = HEAPU8[$0_1 | 0] | HEAPU8[$0_1 + 1 | 0] << 8 | (HEAPU8[$0_1 + 2 | 0] << 16 | HEAPU8[$0_1 + 3 | 0] << 24);
  HEAP32[$6 + 4 >> 2] = $4_1;
  $0_1 = $0_1 + 8 | 0;
  $4_1 = HEAPU8[$0_1 + 4 | 0] | HEAPU8[$0_1 + 5 | 0] << 8 | (HEAPU8[$0_1 + 6 | 0] << 16 | HEAPU8[$0_1 + 7 | 0] << 24);
  HEAP32[$6 + 8 >> 2] = HEAPU8[$0_1 | 0] | HEAPU8[$0_1 + 1 | 0] << 8 | (HEAPU8[$0_1 + 2 | 0] << 16 | HEAPU8[$0_1 + 3 | 0] << 24);
  HEAP32[$6 + 12 >> 2] = $4_1;
  $5_1 = $3_1 ? -528734636 : 528734635;
  $7 = $1_1 ^ 1359893119;
  $14 = $2_1 ^ -1694144372;
  $0_1 = 0;
  $3_1 = HEAP32[16449];
  $1_1 = HEAP32[16448];
  $2_1 = HEAP32[16447];
  $4_1 = HEAP32[16446];
  $8 = HEAP32[16445];
  $15 = HEAP32[16444];
  $16 = HEAP32[16443];
  $13 = HEAP32[16442];
  $9 = -1521486534;
  $17 = 1541459225;
  $11 = 1013904242;
  $20 = -1150833019;
  $19 = 1779033703;
  while (1) {
   $8 = (HEAP32[(HEAPU8[$0_1 + 65574 | 0] << 2) + $6 >> 2] + $3_1 | 0) + $8 | 0;
   $12 = $8 + HEAP32[(HEAPU8[$0_1 + 65575 | 0] << 2) + $6 >> 2] | 0;
   $10 = $9;
   $9 = __wasm_rotl_i32($8 ^ $17, 16);
   $17 = $10 + $9 | 0;
   $18 = __wasm_rotl_i32($17 ^ $3_1, 20);
   $3_1 = $12 + $18 | 0;
   $8 = (HEAP32[(HEAPU8[$0_1 + 65568 | 0] << 2) + $6 >> 2] + $4_1 | 0) + $13 | 0;
   $10 = $8 + HEAP32[(HEAPU8[$0_1 + 65569 | 0] << 2) + $6 >> 2] | 0;
   $13 = $4_1;
   $4_1 = __wasm_rotl_i32($7 ^ $8, 16);
   $7 = $4_1 + $19 | 0;
   $8 = __wasm_rotl_i32($13 ^ $7, 20);
   $13 = $10 + $8 | 0;
   $10 = $7;
   $7 = __wasm_rotl_i32($4_1 ^ $13, 24);
   $19 = $10 + $7 | 0;
   $8 = __wasm_rotl_i32($19 ^ $8, 25);
   $4_1 = ($8 + $3_1 | 0) + HEAP32[(HEAPU8[$0_1 + 65582 | 0] << 2) + $6 >> 2] | 0;
   $10 = $4_1 + HEAP32[(HEAPU8[$0_1 + 65583 | 0] << 2) + $6 >> 2] | 0;
   $15 = (HEAP32[(HEAPU8[$0_1 + 65572 | 0] << 2) + $6 >> 2] + $1_1 | 0) + $15 | 0;
   $12 = $15 + HEAP32[(HEAPU8[$0_1 + 65573 | 0] << 2) + $6 >> 2] | 0;
   $5_1 = __wasm_rotl_i32($5_1 ^ $15, 16);
   $11 = $5_1 + $11 | 0;
   $21 = __wasm_rotl_i32($11 ^ $1_1, 20);
   $1_1 = $12 + $21 | 0;
   $22 = __wasm_rotl_i32($1_1 ^ $5_1, 24);
   $4_1 = __wasm_rotl_i32($4_1 ^ $22, 16);
   $5_1 = (HEAP32[(HEAPU8[$0_1 + 65570 | 0] << 2) + $6 >> 2] + $2_1 | 0) + $16 | 0;
   $12 = $5_1 + HEAP32[(HEAPU8[$0_1 + 65571 | 0] << 2) + $6 >> 2] | 0;
   $5_1 = __wasm_rotl_i32($5_1 ^ $14, 16);
   $14 = $5_1 + $20 | 0;
   $23 = __wasm_rotl_i32($14 ^ $2_1, 20);
   $2_1 = $12 + $23 | 0;
   $12 = $10;
   $10 = $14;
   $14 = __wasm_rotl_i32($2_1 ^ $5_1, 24);
   $10 = $10 + $14 | 0;
   $15 = $4_1 + $10 | 0;
   $16 = __wasm_rotl_i32($15 ^ $8, 20);
   $8 = $12 + $16 | 0;
   $5_1 = __wasm_rotl_i32($4_1 ^ $8, 24);
   $20 = $5_1 + $15 | 0;
   $4_1 = __wasm_rotl_i32($20 ^ $16, 25);
   $12 = $17;
   $17 = __wasm_rotl_i32($3_1 ^ $9, 24);
   $16 = $12 + $17 | 0;
   $3_1 = __wasm_rotl_i32($16 ^ $18, 25);
   $1_1 = ($3_1 + $1_1 | 0) + HEAP32[(HEAPU8[$0_1 + 65580 | 0] << 2) + $6 >> 2] | 0;
   $12 = $1_1 + HEAP32[(HEAPU8[$0_1 + 65581 | 0] << 2) + $6 >> 2] | 0;
   $9 = $3_1;
   $1_1 = __wasm_rotl_i32($1_1 ^ $14, 16);
   $3_1 = $1_1 + $19 | 0;
   $9 = __wasm_rotl_i32($9 ^ $3_1, 20);
   $15 = $12 + $9 | 0;
   $14 = __wasm_rotl_i32($15 ^ $1_1, 24);
   $19 = $14 + $3_1 | 0;
   $3_1 = __wasm_rotl_i32($19 ^ $9, 25);
   $1_1 = $2_1;
   $11 = $11 + $22 | 0;
   $2_1 = __wasm_rotl_i32($11 ^ $21, 25);
   $1_1 = ($1_1 + $2_1 | 0) + HEAP32[(HEAPU8[$0_1 + 65578 | 0] << 2) + $6 >> 2] | 0;
   $12 = $1_1 + HEAP32[(HEAPU8[$0_1 + 65579 | 0] << 2) + $6 >> 2] | 0;
   $9 = $2_1;
   $1_1 = __wasm_rotl_i32($1_1 ^ $7, 16);
   $2_1 = $1_1 + $16 | 0;
   $18 = __wasm_rotl_i32($9 ^ $2_1, 20);
   $16 = $12 + $18 | 0;
   $7 = __wasm_rotl_i32($16 ^ $1_1, 24);
   $9 = $7 + $2_1 | 0;
   $1_1 = __wasm_rotl_i32($9 ^ $18, 25);
   $2_1 = $13;
   $13 = __wasm_rotl_i32($10 ^ $23, 25);
   $2_1 = ($2_1 + $13 | 0) + HEAP32[(HEAPU8[$0_1 + 65576 | 0] << 2) + $6 >> 2] | 0;
   $10 = $2_1 + HEAP32[(HEAPU8[$0_1 + 65577 | 0] << 2) + $6 >> 2] | 0;
   $2_1 = __wasm_rotl_i32($2_1 ^ $17, 16);
   $11 = $2_1 + $11 | 0;
   $18 = __wasm_rotl_i32($11 ^ $13, 20);
   $13 = $10 + $18 | 0;
   $17 = __wasm_rotl_i32($13 ^ $2_1, 24);
   $11 = $17 + $11 | 0;
   $2_1 = __wasm_rotl_i32($11 ^ $18, 25);
   $0_1 = $0_1 + 16 | 0;
   if (($0_1 | 0) != 160) {
    continue
   }
   break;
  };
  HEAP32[16442] = HEAP32[16442] ^ $13 ^ $19;
  HEAP32[16443] = HEAP32[16443] ^ $16 ^ $20;
  HEAP32[16444] = HEAP32[16444] ^ $15 ^ $11;
  HEAP32[16445] = HEAP32[16445] ^ $8 ^ $9;
  HEAP32[16446] = HEAP32[16446] ^ $4_1 ^ $7;
  HEAP32[16447] = HEAP32[16447] ^ $2_1 ^ $14;
  HEAP32[16448] = HEAP32[16448] ^ $1_1 ^ $5_1;
  HEAP32[16449] = HEAP32[16449] ^ $3_1 ^ $17;
 }
 
 function $3() {
  var $0_1 = 0, $1_1 = 0, $2_1 = 0, $3_1 = 0, $4_1 = 0, $5_1 = 0, $6 = 0, $7 = 0;
  block : {
   $3_1 = HEAP32[16433];
   if (!$3_1) {
    break block
   }
   if (HEAP32[16437]) {
    break block
   }
   HEAP32[16437] = 1;
   $4_1 = HEAP32[16438];
   $5_1 = HEAP32[16439];
   $2_1 = HEAP32[16434];
   block1 : {
    if (($3_1 | 0) == ($2_1 | 0)) {
     break block1
    }
    $6 = $3_1 - $2_1 | 0;
    $7 = $6 & 7;
    if ($2_1 - $3_1 >>> 0 <= 4294967288) {
     $3_1 = $2_1 + 65728 | 0;
     $6 = $6 & -8;
     while (1) {
      $1_1 = ($0_1 + $3_1 | 0) + 1864 | 0;
      HEAP8[$1_1 | 0] = 0;
      HEAP8[$1_1 + 1 | 0] = 0;
      HEAP8[$1_1 + 2 | 0] = 0;
      HEAP8[$1_1 + 3 | 0] = 0;
      HEAP8[$1_1 + 4 | 0] = 0;
      HEAP8[$1_1 + 5 | 0] = 0;
      HEAP8[$1_1 + 6 | 0] = 0;
      HEAP8[$1_1 + 7 | 0] = 0;
      $0_1 = $0_1 + 8 | 0;
      if (($6 | 0) != ($0_1 | 0)) {
       continue
      }
      break;
     };
    }
    if (!$7) {
     break block1
    }
    $0_1 = ($0_1 + $2_1 | 0) + 67592 | 0;
    while (1) {
     HEAP8[$0_1 | 0] = 0;
     $0_1 = $0_1 + 1 | 0;
     $7 = $7 - 1 | 0;
     if ($7) {
      continue
     }
     break;
    };
   }
   $4_1 = $2_1 + $4_1 | 0;
   $5_1 = $4_1 >>> 0 < $2_1 >>> 0 ? $5_1 + 1 | 0 : $5_1;
   $2(67592, $4_1, $5_1, 1);
   return;
  }
  wasm2js_trap();
 }
 
 function $4($0_1) {
  $0_1 = $0_1 | 0;
  var $1_1 = 0, $2_1 = 0;
  block : {
   if ($0_1 >>> 0 > 65536) {
    break block
   }
   if (!HEAP32[16437]) {
    break block
   }
   $1_1 = HEAP32[16436];
   if ($1_1 >>> 0 < $0_1 >>> 0) {
    break block
   }
   if (($0_1 | 0) != ($1_1 | 0)) {
    break block
   }
   block1 : {
    if (!$0_1) {
     break block1
    }
    $2_1 = $0_1 & 3;
    $1_1 = 0;
    if ($0_1 >>> 0 >= 4) {
     $0_1 = $0_1 & 131068;
     while (1) {
      HEAP8[$1_1 + 67824 | 0] = HEAPU8[$1_1 + 65768 | 0];
      HEAP8[$1_1 + 67825 | 0] = HEAPU8[$1_1 + 65769 | 0];
      HEAP8[$1_1 + 67826 | 0] = HEAPU8[$1_1 + 65770 | 0];
      HEAP8[$1_1 + 67827 | 0] = HEAPU8[$1_1 + 65771 | 0];
      $1_1 = $1_1 + 4 | 0;
      if (($0_1 | 0) != ($1_1 | 0)) {
       continue
      }
      break;
     };
    }
    if (!$2_1) {
     break block1
    }
    while (1) {
     HEAP8[$1_1 + 67824 | 0] = HEAPU8[$1_1 + 65768 | 0];
     $1_1 = $1_1 + 1 | 0;
     $2_1 = $2_1 - 1 | 0;
     if ($2_1) {
      continue
     }
     break;
    };
   }
   HEAP32[16436] = 0;
   return;
  }
  wasm2js_trap();
 }
 
 function $5() {
  var $0_1 = 0, $1_1 = 0;
  $0_1 = -2096;
  while (1) {
   $1_1 = $0_1 + 67824 | 0;
   HEAP32[$1_1 >> 2] = 0;
   HEAP32[$1_1 + 4 >> 2] = 0;
   $0_1 = $0_1 + 8 | 0;
   if ($0_1) {
    continue
   }
   break;
  };
 }
 
 function __wasm_rotl_i32($0_1, $1_1) {
  var $2_1 = 0, $3_1 = 0;
  $2_1 = $1_1 & 31;
  $3_1 = (-1 >>> $2_1 & $0_1) << $2_1;
  $2_1 = $0_1;
  $0_1 = 0 - $1_1 & 31;
  return $3_1 | ($2_1 & -1 << $0_1) >>> $0_1;
 }
 
 bufferView = HEAPU8;
 initActiveSegments(imports);
 function __wasm_memory_size() {
  return buffer.byteLength / 65536 | 0;
 }
 
 function __wasm_memory_grow(pagesToAdd) {
  pagesToAdd = pagesToAdd | 0;
  var oldPages = __wasm_memory_size() | 0;
  var newPages = oldPages + pagesToAdd | 0;
  if ((oldPages < newPages) && (newPages < 65536)) {
   var newBuffer = new ArrayBuffer(Math_imul(newPages, 65536));
   var newHEAP8 = new Int8Array(newBuffer);
   newHEAP8.set(HEAP8);
   HEAP8 = new Int8Array(newBuffer);
   HEAP16 = new Int16Array(newBuffer);
   HEAP32 = new Int32Array(newBuffer);
   HEAPU8 = new Uint8Array(newBuffer);
   HEAPU16 = new Uint16Array(newBuffer);
   HEAPU32 = new Uint32Array(newBuffer);
   HEAPF32 = new Float32Array(newBuffer);
   HEAPF64 = new Float64Array(newBuffer);
   buffer = newBuffer;
   bufferView = HEAPU8;
  }
  return oldPages;
 }
 
 return {
  "memory": Object.create(Object.prototype, {
   "grow": {
    "value": __wasm_memory_grow
   }, 
   "buffer": {
    "get": function () {
     return buffer;
    }
    
   }
  }), 
  "begin": $0, 
  "update": $1, 
  "finish": $3, 
  "read_output": $4, 
  "clear_ctx": $5
 };
}


return asmFunc({});
}
