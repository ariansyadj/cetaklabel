'use strict';
var t = require('./_util.js');
var m = require('../js/model.js');
var tspl = require('../js/tspl.js');

console.log('== tspl.test ==');
var CR = '\r\n';

// ---- golden: genContoh pada template bawaan (tanpa data -> pakai konten desain) ----
var tpl = m.templateBaru();
var r = tspl.genContoh(tpl, null);
var exp = [
  'SIZE 105 mm,19 mm',
  'GAP 3 mm,0 mm',
  'DIRECTION 1',
  'CODEPAGE 1252',
  'DENSITY 8',
  'SPEED 3',
  'CLS',
  'TEXT 12,6,"1",0,1,1,"Battery iPhone 13"',
  'TEXT 12,27,"0",0,1,1,"LF PP"',
  'BARCODE 12,45,"128",50,1,0,1,2,"INX1033-6"',
  'QRCODE 200,45,M,2,A,0,"INX1033-6"',
  'PRINT 1,1',
  ''
].join(CR);
t.eq(r.teks, exp, 'golden genContoh template iNOX 33x19');
t.eq(tspl.header(tpl).length, 6, 'header 6 baris (tanpa offset)');

// offset ikut muncul bila diisi
var tplOff = m.salin(tpl); tplOff.label.offsetmm = 0.5;
t.ok(tspl.header(tplOff).indexOf('OFFSET 0.5 mm') !== -1, 'OFFSET muncul bila != 0');

// ---- genJob: 4 baris data, kolom 3 -> 2 baris kertas ----
var baris4 = [
  { sku: 'A1', nama: 'N1', varian: 'V1' },
  { sku: 'A2', nama: 'N2', varian: 'V2' },
  { sku: 'A3', nama: 'N3', varian: 'V3' },
  { sku: 'A4', nama: 'N4', varian: 'V4' }
];
function hitung(s, sub) { return s.split(sub).length - 1; }
var j = tspl.genJob(tpl, baris4, {});
t.eq(j.jumlahLabel, 4, 'jumlahLabel 4');
t.eq(j.jumlahBarisKertas, 2, 'jumlahBarisKertas 2 (3+1)');
t.eq(hitung(j.teks, 'CLS'), 2, 'CLS 2x');
t.eq(hitung(j.teks, 'PRINT 1,1'), 2, 'PRINT 2x');
t.eq(hitung(j.teks, 'QRCODE'), 4, 'QRCODE 4x');
t.ok(j.teks.indexOf('TEXT 588,6,"1",0,1,1,"N3"') !== -1, 'kolom ke-3 x=588 dots (73.5mm)');
t.ok(j.teks.indexOf('"A4"') !== -1, 'baris ke-4 ada di baris kertas kedua');

// ---- kopi per baris ----
var j2 = tspl.genJob(tpl, [{ sku: 'X', nama: 'N', varian: 'V', __kopi: 2 }], {});
t.eq(j2.jumlahLabel, 2, 'kopi 2 -> 2 label');
t.eq(j2.jumlahBarisKertas, 1, 'kopi 2 -> 1 baris kertas');

// ---- mode sama: 1 baris data penuh 1 baris kertas (3 salinan) ----
var j3 = tspl.genJob(tpl, [{ sku: 'X', nama: 'N', varian: 'V' }], { modeBaris: 'sama' });
t.eq(j3.jumlahLabel, 3, 'mode sama -> 3 label');
t.eq(hitung(j3.teks, 'QRCODE'), 3, 'mode sama -> QRCODE 3x');

// ---- serial naik per stiker ----
var tplS = m.salin(tpl);
var elS = m.elemenBaru('serial'); elS.id = 'es'; elS.format = '{n:3}'; elS.xmm = 1; elS.ymm = 16; elS.font = '0'; elS.wmm = 10; elS.bind = '';
tplS.elements.push(elS);
var j4 = tspl.genJob(tplS, [{ sku: 'A' }, { sku: 'B' }], {});
t.ok(j4.teks.indexOf('"001"') !== -1 && j4.teks.indexOf('"002"') !== -1, 'serial 001 & 002');
var j5 = tspl.genJob(tplS, [{ sku: 'A' }], { serialMulai: 9 });
t.ok(j5.teks.indexOf('"009"') !== -1, 'serialMulai 9');

// ---- peringatan kolom kosong ----
var j6 = tspl.genJob(tpl, [{ sku: '', nama: 'N', varian: 'V' }], {});
t.ok(j6.peringatan.some(function (p) { return p.indexOf('"sku"') !== -1 && p.indexOf('#1') !== -1; }), 'peringatan kolom sku kosong');

// ---- escape kutip ganda ----
var tplQ = m.salin(tpl);
tplQ.elements[0].bind = '';
tplQ.elements[0].konten = 'He said "x"';
var rq = tspl.genContoh(tplQ, null);
t.ok(rq.teks.indexOf('"He said \'x\'"') !== -1, 'kutip ganda diganti kutip tunggal');

// ---- gambar tanpa _bitmap -> error jelas ----
var tplG = m.salin(tpl);
var elG = m.elemenBaru('gambar'); elG.id = 'eg'; elG.src = 'data:,';
tplG.elements.push(elG);
var gagal = null;
try { tspl.genContoh(tplG, null); } catch (e) { gagal = e.message; }
t.ok(gagal && gagal.indexOf('Gambar') !== -1, 'gambar tanpa bitmap -> error');
// dengan _bitmap terpasang -> keluar BITMAP
elG._bitmap = { wb: 2, h: 8, hex: 'AA55AA55AA55AA55' };
var rg = tspl.genContoh(tplG, null);
t.ok(rg.teks.indexOf('BITMAP 12,12,2,8,0,"AA55AA55AA55AA55"') !== -1, 'BITMAP ter-emit');

// ---- word wrap ----
t.eq(tspl.bungkus('aaaa bbbb', '2', 1, 32), ['aa', 'aa', 'bb', 'bb'], 'bungkus potong paksa + spasi');
t.eq(tspl.bungkus('satu dua', '2', 1, 128), ['satu dua'], 'bungkus muat 1 baris');

// ---- dimensi ----
var d = tspl.dimensi(tpl);
t.eq(d.wDots, 264, 'label 264 dots');
t.eq(d.mediaDots, 840, 'media 840 dots');
t.eq(d.kolom, 3, 'dimensi kolom 3');

// ---- barcode EAN13 12 digit: teks tetap apa adanya (info fix tersedia di UI) ----
var tplE = m.salin(tpl);
tplE.elements = [Object.assign(m.elemenBaru('barcode', 1, 1), { id: 'b', sim: 'EAN13', bind: '', konten: '400638133393' })];
var rE = tspl.genContoh(tplE, null);
t.ok(rE.teks.indexOf('"EAN13",') !== -1 && rE.teks.indexOf('"400638133393"') !== -1, 'EAN13 emit apa adanya');

t.selesai('tspl.test');
