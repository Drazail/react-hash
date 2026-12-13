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
  base64DecodeToExistingUint8Array(bufferView, 65536, "Z+YJaoWuZ7ty8248OvVPpX9SDlGMaAWbq9mDHxnN4FsBI0VniavN7/7cuph2VDIQ8OHSww==");
  base64DecodeToExistingUint8Array(bufferView, 65601, "AQIDBAUGBwgJCgsMDQ4PBwQNAQoGDwMMAAkFAg4LCAMKDgQJDwgBAgcABg0LBQwBCQsKAAgMBA0DBw8OBQYCBAAFCQcMAgoOAQMICwYPDQUOBwAJAgsEDQYPCAEKAwwGCwMHAA0FCg4PCAwECQECDwUBAwcOBgkLCAwCCgAEDQgGBAEDCw8ABQwCDQkHCg4MDwoEAQUIBwYCDQ4AAwkLAAAAAJl5glqh69lu3Lwbj079U6nmi6JQJNFNXPM+cG3pdm16");
  base64DecodeToExistingUint8Array(bufferView, 65808, "Cw4PDAUIBwkLDQ4PBgcJCAcGCA0LCQcPBwwPCQsHDQwLDQYHDgkNDw4IDQYFDAcFCwwODw4PCQgJDgUGCAYFDAkPBQsGCA0MBQwNDgsIBQYICQkLDQ8PBQcHCAsODgwGCQ0PBwwICQsHBwwHBg8NCwkHDwsIBgYODA0FDg0NBwUPBQgLDg4GDgYJDAkMBQ8ICAUMCQwFDgYIDQYFDw0LCw==");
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
  block : {
   if (($0_1 | 0) != 1) {
    break block
   }
   if (($1_1 | 0) != 20) {
    break block
   }
   $0_1 = -2096;
   while (1) {
    $1_1 = $0_1 + 68064 | 0;
    HEAP32[$1_1 >> 2] = 0;
    HEAP32[$1_1 + 4 >> 2] = 0;
    $0_1 = $0_1 + 8 | 0;
    if ($0_1) {
     continue
    }
    break;
   };
   $0_1 = HEAP32[16389];
   HEAP32[16506] = HEAP32[16388];
   HEAP32[16507] = $0_1;
   HEAP32[16496] = 20;
   HEAP32[16492] = 1;
   HEAP32[16493] = 64;
   $0_1 = HEAP32[16391];
   HEAP32[16508] = HEAP32[16390];
   HEAP32[16509] = $0_1;
   $0_1 = HEAP32[16393];
   HEAP32[16502] = HEAP32[16392];
   HEAP32[16503] = $0_1;
   $0_1 = HEAP32[16395];
   HEAP32[16504] = HEAP32[16394];
   HEAP32[16505] = $0_1;
   HEAP32[16506] = HEAP32[16396];
   return 68064;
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
   $1_1 = HEAP32[16493];
   if (!$1_1) {
    break block
   }
   if (HEAP32[16497]) {
    break block
   }
   $3_1 = HEAP32[16498] ^ -1;
   $2_1 = HEAP32[16494];
   $4_1 = $3_1 - $2_1 | 0;
   if ((HEAP32[16499] ^ -1) == ($2_1 >>> 0 > $3_1 >>> 0 | 0) & $0_1 >>> 0 > $4_1 >>> 0) {
    break block
   }
   $3_1 = 68064;
   block5 : {
    block1 : {
     if (!$0_1) {
      break block1
     }
     if (!$2_1) {
      break block1
     }
     $3_1 = $1_1 - $2_1 | 0;
     $3_1 = $0_1 >>> 0 > $3_1 >>> 0 ? $3_1 : $0_1;
     if (($1_1 | 0) != ($2_1 | 0)) {
      $4_1 = $3_1 & 3;
      $1_1 = 0;
      if ($3_1 - 1 >>> 0 >= 3) {
       $6 = $2_1 + 65968 | 0;
       $7 = $3_1 & 131068;
       while (1) {
        $5_1 = $1_1 + $6 | 0;
        HEAP8[$5_1 + 1864 | 0] = HEAPU8[$1_1 + 68064 | 0];
        HEAP8[$5_1 + 1865 | 0] = HEAPU8[$1_1 + 68065 | 0];
        HEAP8[$5_1 + 1866 | 0] = HEAPU8[$1_1 + 68066 | 0];
        HEAP8[$5_1 + 1867 | 0] = HEAPU8[$1_1 + 68067 | 0];
        $1_1 = $1_1 + 4 | 0;
        if (($7 | 0) != ($1_1 | 0)) {
         continue
        }
        break;
       };
      }
      if ($4_1) {
       $2_1 = $2_1 + 67832 | 0;
       while (1) {
        HEAP8[$1_1 + $2_1 | 0] = HEAPU8[$1_1 + 68064 | 0];
        $1_1 = $1_1 + 1 | 0;
        $4_1 = $4_1 - 1 | 0;
        if ($4_1) {
         continue
        }
        break;
       };
      }
      $1_1 = HEAP32[16494];
     }
     HEAP32[16494] = $1_1 + $3_1;
     $0_1 = $0_1 - $3_1 | 0;
     if (!$0_1) {
      break block5
     }
     $2(67832);
     $2_1 = HEAP32[16499];
     $1_1 = HEAP32[16493];
     $4_1 = HEAP32[16498] + $1_1 | 0;
     $2_1 = $1_1 >>> 0 > $4_1 >>> 0 ? $2_1 + 1 | 0 : $2_1;
     HEAP32[16498] = $4_1;
     HEAP32[16499] = $2_1;
     HEAP32[16494] = 0;
     $3_1 = $3_1 + 68064 | 0;
    }
    if ($0_1 >>> 0 > $1_1 >>> 0) {
     while (1) {
      $2($3_1);
      $2_1 = HEAP32[16499];
      $1_1 = HEAP32[16493];
      $4_1 = HEAP32[16498] + $1_1 | 0;
      $2_1 = $1_1 >>> 0 > $4_1 >>> 0 ? $2_1 + 1 | 0 : $2_1;
      HEAP32[16498] = $4_1;
      HEAP32[16499] = $2_1;
      $3_1 = $1_1 + $3_1 | 0;
      $0_1 = $0_1 - $1_1 | 0;
      if ($1_1 >>> 0 < $0_1 >>> 0) {
       continue
      }
      break;
     }
    }
    if (!$0_1) {
     break block5
    }
    $2_1 = $0_1 & 3;
    $1_1 = 0;
    if ($0_1 >>> 0 >= 4) {
     $5_1 = $0_1 & -4;
     while (1) {
      $4_1 = $1_1 + $3_1 | 0;
      HEAP8[$1_1 + 67832 | 0] = HEAPU8[$4_1 | 0];
      HEAP8[$1_1 + 67833 | 0] = HEAPU8[$4_1 + 1 | 0];
      HEAP8[$1_1 + 67834 | 0] = HEAPU8[$4_1 + 2 | 0];
      HEAP8[$1_1 + 67835 | 0] = HEAPU8[$4_1 + 3 | 0];
      $1_1 = $1_1 + 4 | 0;
      if (($5_1 | 0) != ($1_1 | 0)) {
       continue
      }
      break;
     };
    }
    if ($2_1) {
     while (1) {
      HEAP8[$1_1 + 67832 | 0] = HEAPU8[$1_1 + $3_1 | 0];
      $1_1 = $1_1 + 1 | 0;
      $2_1 = $2_1 - 1 | 0;
      if ($2_1) {
       continue
      }
      break;
     }
    }
    HEAP32[16494] = $0_1;
   }
   return;
  }
  wasm2js_trap();
 }
 
 function $2($0_1) {
  var $1_1 = 0, $2_1 = 0, $3_1 = 0, $4_1 = 0, $5_1 = 0, $6 = 0, $7 = 0, $8 = 0, $9 = 0, $10 = 0, $11 = 0, $12 = 0, $13 = 0, $14 = 0, $15 = 0, $16 = 0, $17 = 0, $18 = 0, $19 = 0;
  $1_1 = $0_1 + 56 | 0;
  $2_1 = HEAPU8[$1_1 + 4 | 0] | HEAPU8[$1_1 + 5 | 0] << 8 | (HEAPU8[$1_1 + 6 | 0] << 16 | HEAPU8[$1_1 + 7 | 0] << 24);
  $5_1 = 65472;
  $3_1 = $5_1 + 56 | 0;
  HEAP32[$3_1 >> 2] = HEAPU8[$1_1 | 0] | HEAPU8[$1_1 + 1 | 0] << 8 | (HEAPU8[$1_1 + 2 | 0] << 16 | HEAPU8[$1_1 + 3 | 0] << 24);
  HEAP32[$3_1 + 4 >> 2] = $2_1;
  $1_1 = $0_1 + 48 | 0;
  $2_1 = HEAPU8[$1_1 + 4 | 0] | HEAPU8[$1_1 + 5 | 0] << 8 | (HEAPU8[$1_1 + 6 | 0] << 16 | HEAPU8[$1_1 + 7 | 0] << 24);
  $3_1 = $5_1 + 48 | 0;
  HEAP32[$3_1 >> 2] = HEAPU8[$1_1 | 0] | HEAPU8[$1_1 + 1 | 0] << 8 | (HEAPU8[$1_1 + 2 | 0] << 16 | HEAPU8[$1_1 + 3 | 0] << 24);
  HEAP32[$3_1 + 4 >> 2] = $2_1;
  $1_1 = $0_1 + 40 | 0;
  $2_1 = HEAPU8[$1_1 + 4 | 0] | HEAPU8[$1_1 + 5 | 0] << 8 | (HEAPU8[$1_1 + 6 | 0] << 16 | HEAPU8[$1_1 + 7 | 0] << 24);
  $3_1 = $5_1 + 40 | 0;
  HEAP32[$3_1 >> 2] = HEAPU8[$1_1 | 0] | HEAPU8[$1_1 + 1 | 0] << 8 | (HEAPU8[$1_1 + 2 | 0] << 16 | HEAPU8[$1_1 + 3 | 0] << 24);
  HEAP32[$3_1 + 4 >> 2] = $2_1;
  $1_1 = $0_1 + 32 | 0;
  $2_1 = HEAPU8[$1_1 + 4 | 0] | HEAPU8[$1_1 + 5 | 0] << 8 | (HEAPU8[$1_1 + 6 | 0] << 16 | HEAPU8[$1_1 + 7 | 0] << 24);
  $3_1 = $5_1 + 32 | 0;
  HEAP32[$3_1 >> 2] = HEAPU8[$1_1 | 0] | HEAPU8[$1_1 + 1 | 0] << 8 | (HEAPU8[$1_1 + 2 | 0] << 16 | HEAPU8[$1_1 + 3 | 0] << 24);
  HEAP32[$3_1 + 4 >> 2] = $2_1;
  $1_1 = $0_1 + 24 | 0;
  $2_1 = HEAPU8[$1_1 + 4 | 0] | HEAPU8[$1_1 + 5 | 0] << 8 | (HEAPU8[$1_1 + 6 | 0] << 16 | HEAPU8[$1_1 + 7 | 0] << 24);
  $3_1 = $5_1 + 24 | 0;
  HEAP32[$3_1 >> 2] = HEAPU8[$1_1 | 0] | HEAPU8[$1_1 + 1 | 0] << 8 | (HEAPU8[$1_1 + 2 | 0] << 16 | HEAPU8[$1_1 + 3 | 0] << 24);
  HEAP32[$3_1 + 4 >> 2] = $2_1;
  $1_1 = $0_1 + 16 | 0;
  $2_1 = HEAPU8[$1_1 + 4 | 0] | HEAPU8[$1_1 + 5 | 0] << 8 | (HEAPU8[$1_1 + 6 | 0] << 16 | HEAPU8[$1_1 + 7 | 0] << 24);
  $3_1 = $5_1 + 16 | 0;
  HEAP32[$3_1 >> 2] = HEAPU8[$1_1 | 0] | HEAPU8[$1_1 + 1 | 0] << 8 | (HEAPU8[$1_1 + 2 | 0] << 16 | HEAPU8[$1_1 + 3 | 0] << 24);
  HEAP32[$3_1 + 4 >> 2] = $2_1;
  $2_1 = HEAPU8[$0_1 + 4 | 0] | HEAPU8[$0_1 + 5 | 0] << 8 | (HEAPU8[$0_1 + 6 | 0] << 16 | HEAPU8[$0_1 + 7 | 0] << 24);
  HEAP32[$5_1 >> 2] = HEAPU8[$0_1 | 0] | HEAPU8[$0_1 + 1 | 0] << 8 | (HEAPU8[$0_1 + 2 | 0] << 16 | HEAPU8[$0_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 4 >> 2] = $2_1;
  $2_1 = $0_1 + 8 | 0;
  $0_1 = HEAPU8[$2_1 + 4 | 0] | HEAPU8[$2_1 + 5 | 0] << 8 | (HEAPU8[$2_1 + 6 | 0] << 16 | HEAPU8[$2_1 + 7 | 0] << 24);
  HEAP32[$5_1 + 8 >> 2] = HEAPU8[$2_1 | 0] | HEAPU8[$2_1 + 1 | 0] << 8 | (HEAPU8[$2_1 + 2 | 0] << 16 | HEAPU8[$2_1 + 3 | 0] << 24);
  HEAP32[$5_1 + 12 >> 2] = $0_1;
  $0_1 = 0;
  $11 = HEAP32[16502];
  $12 = $11;
  $13 = HEAP32[16506];
  $1_1 = $13;
  $14 = HEAP32[16505];
  $15 = $14;
  $16 = HEAP32[16504];
  $9 = $16;
  $17 = HEAP32[16503];
  $18 = $17;
  while (1) {
   $3_1 = $18;
   $2_1 = $15;
   $6 = HEAP32[(HEAPU8[$0_1 + 65600 | 0] << 2) + $5_1 >> 2];
   block5 : {
    block4 : {
     block3 : {
      block2 : {
       block1 : {
        block : {
         $7 = $0_1 >>> 4 | 0;
         switch ($7 | 0) {
         case 0:
          break block;
         case 1:
          break block1;
         case 2:
          break block2;
         case 3:
          break block3;
         default:
          break block4;
         };
        }
        $4_1 = $2_1 ^ $9 ^ $3_1;
        break block5;
       }
       $4_1 = ($3_1 ^ -1) & $2_1 | $3_1 & $9;
       break block5;
      }
      $4_1 = ($9 ^ -1 | $3_1) ^ $2_1;
      break block5;
     }
     $4_1 = $2_1 & $3_1 | ($2_1 ^ -1) & $9;
     break block5;
    }
    $4_1 = ($2_1 ^ -1 | $9) ^ $3_1;
   }
   $18 = __wasm_rotl_i32(($6 + ($4_1 + $12 | 0) | 0) + HEAP32[($7 << 2) + 65760 >> 2] | 0, HEAPU8[$0_1 + 65808 | 0]) + $1_1 | 0;
   $15 = __wasm_rotl_i32($9, 10);
   $12 = $1_1;
   $1_1 = $2_1;
   $9 = $3_1;
   $0_1 = $0_1 + 1 | 0;
   if (($0_1 | 0) != 80) {
    continue
   }
   break;
  };
  $0_1 = 80;
  $3_1 = $11;
  $2_1 = $13;
  $8 = $14;
  $6 = $16;
  $7 = $17;
  while (1) {
   $4_1 = $7;
   $10 = $8;
   $19 = HEAP32[(HEAPU8[$0_1 + 65600 | 0] << 2) + $5_1 >> 2];
   block11 : {
    block10 : {
     block9 : {
      block8 : {
       block7 : {
        block6 : {
         $7 = $0_1 - 80 >>> 4 | 0;
         switch ($7 - 1 | 0) {
         case 0:
          break block6;
         case 1:
          break block7;
         case 2:
          break block8;
         case 3:
          break block9;
         default:
          break block10;
         };
        }
        $8 = $4_1 & $10 | ($10 ^ -1) & $6;
        break block11;
       }
       $8 = $10 ^ ($4_1 | $6 ^ -1);
       break block11;
      }
      $8 = $10 & ($4_1 ^ -1) | $4_1 & $6;
      break block11;
     }
     $8 = $4_1 ^ ($6 ^ $10);
     break block11;
    }
    $8 = $4_1 ^ ($10 ^ -1 | $6);
   }
   $7 = __wasm_rotl_i32(($19 + ($8 + $3_1 | 0) | 0) + HEAP32[($7 << 2) + 65780 >> 2] | 0, HEAPU8[$0_1 + 65808 | 0]) + $2_1 | 0;
   $8 = __wasm_rotl_i32($6, 10);
   $3_1 = $2_1;
   $2_1 = $10;
   $6 = $4_1;
   $0_1 = $0_1 + 1 | 0;
   if (($0_1 | 0) != 160) {
    continue
   }
   break;
  };
  HEAP32[16506] = $4_1 + ($18 + $11 | 0);
  HEAP32[16505] = ($12 + $13 | 0) + $7;
  HEAP32[16504] = $3_1 + ($1_1 + $14 | 0);
  HEAP32[16503] = $2_1 + ($15 + $16 | 0);
  HEAP32[16502] = ($9 + $17 | 0) + $8;
 }
 
 function $3() {
  var $0_1 = 0, $1_1 = 0, $2_1 = 0, $3_1 = 0, $4_1 = 0, $5_1 = 0, $6 = 0, $7 = 0;
  block : {
   $1_1 = HEAP32[16493];
   if (!$1_1) {
    break block
   }
   if (HEAP32[16497]) {
    break block
   }
   HEAP32[16497] = 1;
   $5_1 = HEAP32[16498];
   $6 = HEAP32[16499];
   $4_1 = HEAP32[16494];
   if (($1_1 | 0) != ($4_1 | 0)) {
    $2_1 = $1_1 - $4_1 | 0;
    $7 = $2_1 & 7;
    if ($4_1 - $1_1 >>> 0 <= 4294967288) {
     $1_1 = $4_1 + 65968 | 0;
     $2_1 = $2_1 & -8;
     while (1) {
      $3_1 = ($0_1 + $1_1 | 0) + 1864 | 0;
      HEAP8[$3_1 | 0] = 0;
      HEAP8[$3_1 + 1 | 0] = 0;
      HEAP8[$3_1 + 2 | 0] = 0;
      HEAP8[$3_1 + 3 | 0] = 0;
      HEAP8[$3_1 + 4 | 0] = 0;
      HEAP8[$3_1 + 5 | 0] = 0;
      HEAP8[$3_1 + 6 | 0] = 0;
      HEAP8[$3_1 + 7 | 0] = 0;
      $0_1 = $0_1 + 8 | 0;
      if (($2_1 | 0) != ($0_1 | 0)) {
       continue
      }
      break;
     };
    }
    if ($7) {
     $0_1 = ($0_1 + $4_1 | 0) + 67832 | 0;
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
    $1_1 = HEAP32[16494];
   }
   if (($1_1 | 0) == 64) {
    $2(67832);
    $1_1 = 0;
    HEAP32[16494] = 0;
    $0_1 = -64;
    while (1) {
     $2_1 = $0_1 + 67896 | 0;
     HEAP32[$2_1 >> 2] = 0;
     HEAP32[$2_1 + 4 >> 2] = 0;
     $0_1 = $0_1 + 8 | 0;
     if ($0_1) {
      continue
     }
     break;
    };
   }
   HEAP8[$1_1 + 67832 | 0] = 128;
   if (HEAPU32[16494] >= 56) {
    $2(67832);
    $0_1 = -64;
    while (1) {
     $2_1 = $0_1 + 67896 | 0;
     HEAP32[$2_1 >> 2] = 0;
     HEAP32[$2_1 + 4 >> 2] = 0;
     $0_1 = $0_1 + 8 | 0;
     if ($0_1) {
      continue
     }
     break;
    };
   }
   $5_1 = $4_1 + $5_1 | 0;
   $6 = $5_1 >>> 0 < $4_1 >>> 0 ? $6 + 1 | 0 : $6;
   HEAP32[16972] = $5_1 << 3;
   HEAP32[16973] = $6 << 3 | $5_1 >>> 29;
   $2(67832);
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
   if (!HEAP32[16497]) {
    break block
   }
   $1_1 = HEAP32[16496];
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
      HEAP8[$1_1 + 68064 | 0] = HEAPU8[$1_1 + 66008 | 0];
      HEAP8[$1_1 + 68065 | 0] = HEAPU8[$1_1 + 66009 | 0];
      HEAP8[$1_1 + 68066 | 0] = HEAPU8[$1_1 + 66010 | 0];
      HEAP8[$1_1 + 68067 | 0] = HEAPU8[$1_1 + 66011 | 0];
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
     HEAP8[$1_1 + 68064 | 0] = HEAPU8[$1_1 + 66008 | 0];
     $1_1 = $1_1 + 1 | 0;
     $2_1 = $2_1 - 1 | 0;
     if ($2_1) {
      continue
     }
     break;
    };
   }
   HEAP32[16496] = 0;
   return;
  }
  wasm2js_trap();
 }
 
 function $5() {
  var $0_1 = 0, $1_1 = 0;
  $0_1 = -2096;
  while (1) {
   $1_1 = $0_1 + 68064 | 0;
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
