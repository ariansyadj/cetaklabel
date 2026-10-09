'use strict';
var t = require('./_util.js');
var m = require('../js/model.js');

console.log('== model.test ==');

var tpl = m.templateBaru();
t.eq(tpl.v, 1, 'versi skema 1');
t.eq(tpl.label.wmm, 33, 'label 33mm');
t.eq(tpl.label.kolom, 3, 'kolom 3 (roll 3 line)');
t.eq(tpl.elements.length, 4, '4 elemen bawaan');
t.eq(tpl.elements[0].tipe, 'text', 'e1 text');

// round-trip JSON idempoten
var r1 = JSON.stringify(m.dariJSON(m.keJSON(tpl)));
var r2 = JSON.stringify(m.dariJSON(m.keJSON(m.dariJSON(m.keJSON(tpl)))));
t.eq(r1, r2, 'round-trip JSON idempoten');

// migrasi dari template lama (tanpa v / pakai field "type")
var lama = { name: 'x', label: { wmm: 40, hmm: 30 }, elements: [{ type: 'text', xmm: 1, ymm: 1, konten: 'a' }] };
var mig = m.migrasi(lama);
t.eq(mig.v, 1, 'migrasi v=1');
t.eq(mig.label.hmm, 30, 'migrasi isi label dipertahankan');
t.eq(mig.label.wmm, 40, 'migrasi wmm');
t.eq(mig.elements[0].tipe, 'text', 'migrasi type->tipe');
t.ok(!!mig.elements[0].id, 'migrasi beri id');
t.ok(mig.elements[0].font !== undefined, 'migrasi isi default font');

// tolak versi lebih baru
var err = null;
try { m.migrasi({ v: 99 }); } catch (e) { err = e.message; }
t.ok(err && err.indexOf('lebih baru') !== -1, 'tolak file v lebih baru');

// validasi default bersih
t.eq(m.cekTpl(m.templateBaru()).length, 0, 'cekTpl default tanpa isu');

// validasi menangkap masalah
var rusak = m.templateBaru();
rusak.label.density = 99;
var isu = m.cekTpl(rusak);
t.ok(isu.some(function (x) { return x.pesan.indexOf('Density') !== -1; }), 'deteksi density invalid');

// EAN13 checksum
t.eq(m.eanCheckDigit('400638133393'), 1, 'EAN13 check digit contoh = 1');
var e1 = m.cekKonten({ tipe: 'barcode', sim: 'EAN13' }, '4006381333931');
t.ok(!e1.some(function (x) { return x.level === 'error'; }), 'EAN13 valid tanpa error');
var e2 = m.cekKonten({ tipe: 'barcode', sim: 'EAN13' }, '4006381333932');
t.ok(e2.some(function (x) { return x.level === 'error'; }), 'EAN13 checksum salah -> error');
var e3 = m.cekKonten({ tipe: 'barcode', sim: 'EAN13' }, '400638133393');
t.eq(e3[0].teksFix, '4006381333931', 'EAN13 12 digit -> info + teksFix');

// ITF, Code39, kosong
t.ok(m.cekKonten({ tipe: 'barcode', sim: 'ITF' }, '12345').length > 0, 'ITF ganjil -> error');
t.eq(m.cekKonten({ tipe: 'barcode', sim: 'ITF' }, '1234').length, 0, 'ITF genap ok');
t.ok(m.cekKonten({ tipe: 'barcode', sim: '39' }, 'abc').length > 0, 'Code39 lowercase -> error');
t.eq(m.cekKonten({ tipe: 'barcode', sim: '39' }, 'ABC-123').length, 0, 'Code39 ok');
t.ok(m.cekKonten({ tipe: 'text' }, '').length === 0, 'teks kosong bukan urusan barcode-checker');
t.ok(m.cekKonten({ tipe: 'barcode', sim: '128' }, '').length > 0, 'barcode kosong -> error');

// saran fix diterapkan
var saran = m.terapkanTeksFix(null, 'abc', [{ teksFix: 'ABC' }]);
t.eq(saran, 'ABC', 'terapkanTeksFix');

// presets
t.eq(m.PRESETS.length, 3, '3 preset (SKU 33x19, umum 40x30, kartu tes)');
t.ok(!!m.templateKartuTes('K'), 'kartu tes dibuat');
var kt = m.templateKartuTes('K');
t.eq(kt.label.wmm, 60, 'kartu tes 60mm');
t.ok(kt.elements.length > 15, 'kartu tes punya banyak elemen (' + kt.elements.length + ')');
t.ok(m.cekTpl(kt).filter(function (x) { return x.level === 'error'; }).length === 0, 'kartu tes bebas error validasi');
t.eq(m.PRESETS[0].buat('N').name, 'N', 'preset pakai nama');

t.selesai('model.test');
