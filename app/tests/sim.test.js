'use strict';
var t = require('./_util.js');
var S = require('../js/sim.js');

console.log('== sim.test ==');

// --- konversi satuan ---
t.eq(S.keMm('105 mm'), 105, '105 mm');
t.eq(S.keMm('4 in'), 101.6, '4 inci = 101.6 mm');
t.eq(S.keMm('40'), 1016, 'tanpa satuan = inci');

t.eq(S.pisahArgumen('12,6,"2",0,1,1,"Battery iPhone 13"').length, 7, 'TEXT = 7 argumen');
t.eq(S.pisahArgumen('12,6,"2",0,1,1,"Battery iPhone 13"')[6].v, 'Battery iPhone 13', 'isi teks dengan spasi');
var d = S.pisahArgumen('12,6,"2",0,1,1,"a, b, c"');
t.eq(d.length, 7, 'koma di dalam kutip tidak memisah');
t.eq(d[6].v, 'a, b, c', 'isi berkoma utuh');
t.eq(d[6].q, true, 'penanda kutip');

// --- parse job lengkap ---
// PENTING: di TSPL, x,y TIDAK diapit kutip — kutip hanya untuk "font" dan "isi".
var job = [
  'SIZE 105 mm,19 mm', 'GAP 3 mm,0 mm', 'DIRECTION 1', 'CODEPAGE 1252',
  'DENSITY 8', 'SPEED 3', 'CLS',
  'TEXT 12,6,"1",0,1,1,"Battery iPhone 13"',
  'BARCODE 12,45,"128",50,1,0,1,2,"INX1033-6"',
  'QRCODE 200,45,M,2,A,0,"INX1033-6"',
  'BAR 12,152,288,4', 'BOX 16,150,300,230,2', 'PRINT 1,1',
  'CLS', 'TEXT 300,6,"1",0,1,1,"Lcd iPhone 11"', 'PRINT 1,1'
].join('\r\n');

var p = S.parse(job);
t.eq(p.header.wmm, 105, 'SIZE lebar');
t.eq(p.header.hmm, 19, 'SIZE tinggi');
t.eq(p.header.gap, 3, 'GAP');
t.eq(p.header.codepage, 1252, 'CODEPAGE');
t.eq(p.header.density, 8, 'DENSITY');
t.eq(p.blok.length, 2, 'dua blok label');
t.eq(p.blok[0].length, 5, 'blok 1 = 5 perintah gambar (PRINT tak dihitung)');
t.eq(p.blok[1].length, 1, 'blok 2 = 1 perintah');
t.eq(p.blok[0][0].cmd, 'TEXT', 'perintah pertama TEXT');
// indeks argumen: BARCODE x,y,"type",h,hri,rot,narrow,wide,"isi" → type=2, isi=8
t.eq(p.blok[0][1].args[0].v, '12', 'x barcode');
t.eq(p.blok[0][1].args[2].v, '128', 'tipe barcode');
t.eq(p.blok[0][1].args[8].v, 'INX1033-6', 'isi barcode');
// QRCODE x,y,ecc,cell,mode,rot,"isi" → ecc=2, cell=3, isi=6
t.eq(p.blok[0][2].args[2].v, 'M', 'ecc QR');
t.eq(p.blok[0][2].args[3].v, '2', 'cell QR');
t.eq(p.blok[0][2].args[6].v, 'INX1033-6', 'isi QR');
t.eq(p.blok[0][3].args[2].v, '288', 'lebar BAR');
t.eq(p.blok[0][4].args[4].v, '2', 'tebal BOX');

// --- job tanpa CLS di awal & tanpa PRINT ---
var p2 = S.parse('SIZE 40 mm,30 mm\r\nTEXT 8,8,"0",0,1,1,"X"');
t.eq(p2.blok.length, 1, 'blok dibuat otomatis');
t.eq(p2.blok[0][0].cmd, 'TEXT', 'perintah ada');

// --- blok kosong ---
var p3 = S.parse('SIZE 40 mm,30 mm\nCLS\nPRINT 1,1');
t.eq(p3.blok.length, 0, 'CLS kosong = tak ada blok');
t.eq(p3.header.hmm, 30, 'header tetap terbaca');

t.selesai('sim.test');