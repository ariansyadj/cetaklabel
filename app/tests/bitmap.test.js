'use strict';
var t = require('./_util.js');
var b = require('../js/bitmap.js');

console.log('== bitmap.test ==');

function grayDari(fn, w, h) { var g = new Uint8Array(w * h); for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) g[y * w + x] = fn(x, y); return g; }

// semua hitam 8x8 -> tiap byte 0x00 (bit 0 = hitam!)
var allBlack = b.ambang(grayDari(function () { return 0; }, 8, 8), 8, 8, 128, false);
t.eq(b.bitsKeHex(allBlack, 8, 8).hex, '0000000000000000', 'hitam penuh -> 00 x8');

// semua putih
var allWhite = b.ambang(grayDari(function () { return 255; }, 8, 8), 8, 8, 128, false);
t.eq(b.bitsKeHex(allWhite, 8, 8).hex, 'FFFFFFFFFFFFFFFF', 'putih penuh -> FF x8');

// papan catur 8x8 (hitam bila x+y genap) -> baris genap 0x55 (01010101), ganjil 0xAA
var chess = b.ambang(grayDari(function (x, y) { return (x + y) % 2 === 0 ? 0 : 255; }, 8, 8), 8, 8, 128, false);
t.eq(b.bitsKeHex(chess, 8, 8).hex, '55AA55AA55AA55AA', 'papan catur 8x8');

// lebar 4 (padding baris harus tetap 1/putih di luar area)
var w4 = b.ambang(grayDari(function (x, y) { return (x === 0 && y === 0) ? 0 : 255; }, 4, 1), 4, 1, 128, false);
t.eq(b.bitsKeHex(w4, 4, 1).hex, '7F', 'piksel hitam kiri, width 4 -> 7F');
t.eq(b.bitsKeHex(w4, 4, 1).wb, 1, 'width 4 -> 1 byte');

// width 9 -> 2 byte; titik hitam di x=8 (byte kedua, bit MSB)
var w9 = b.ambang(grayDari(function (x) { return x === 8 ? 0 : 255; }, 9, 1), 9, 1, 128, false);
t.eq(b.bitsKeHex(w9, 9, 1).hex, 'FF7F', 'width 9, hitam di x=8 -> FF7F');

// invert
var inv = b.ambang(grayDari(function () { return 0; }, 8, 1), 8, 1, 128, true);
t.eq(b.bitsKeHex(inv, 8, 1).hex, 'FF', 'invert hitam -> putih');

// round-trip hex -> bits
var bits2 = b.hexKeBits('55AA55AA', 8, 4);
var hex2 = b.bitsKeHex(bits2, 8, 4).hex;
t.eq(hex2, '55AA55AA', 'round-trip hex');

// dither: area abu-abu 50% harus menghasilkan campuran (bukan blok penuh)
var grayMid = b.ditherFS(grayDari(function () { return 128; }, 16, 16), 16, 16, 128, false);
var hitam = 0; for (var i = 0; i < grayMid.length; i++) hitam += grayMid[i];
t.ok(hitam > 40 && hitam < 216, 'dither abu-abu 50% -> campuran (' + hitam + '/256 hitam)');

// grayDariRGBA: transparan dianggap putih
var rgba = new Uint8ClampedArray([0, 0, 0, 0, 0, 0, 0, 255]); // px0 transparan-hitam, px1 opaque-hitam
var g = b.grayDariRGBA(rgba, 2, 1);
t.ok(g[0] > 240 && g[1] < 10, 'alpha 0 -> putih, opaque hitam -> 0');

t.selesai('bitmap.test');
