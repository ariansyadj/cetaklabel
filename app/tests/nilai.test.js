'use strict';
var t = require('./_util.js');
var n = require('../js/nilai.js');

console.log('== nilai.test ==');
t.eq(n.pad(7, 5), '00007', 'pad 7 -> 5 digit');
t.eq(n.pad(123456, 3), '123456', 'pad tak memotong');
t.eq(n.fmtSerial(42, 'SN-{n:5}'), 'SN-00042', 'format SN-{n:5}');
t.eq(n.fmtSerial(42, '{n}'), '42', 'format {n}');
t.eq(n.fmtSerial(42, ''), '42', 'format kosong -> polos');
t.eq(n.fmtSerial(42, '5'), '00042', 'format "5" -> pad 5');

var d = new Date(2026, 9, 9, 8, 5, 3); // 9 Okt 2026 08:05:03
t.eq(n.fmtTanggal('DD-MM-YYYY', d), '09-10-2026', 'tanggal DD-MM-YYYY');
t.eq(n.fmtTanggal('YYYY/MM/DD HH:mm:ss', d), '2026/10/09 08:05:03', 'tanggal panjang');
t.eq(n.fmtTanggal('DD-MM-YY', d), '09-10-26', 'tanggal YY');

t.eq(n.dariBaris({ SKU: 'INX1033-6' }, 'SKU'), 'INX1033-6', 'ambil kolom');
t.eq(n.dariBaris({ SKU: 123 }, 'SKU'), '123', 'angka -> string');
t.eq(n.dariBaris({}, 'SKU'), '', 'kolom tak ada -> kosong');
var dt = new Date(2026, 0, 5);
t.eq(n.dariBaris({ tgl: dt }, 'tgl'), '05-01-2026', 'Date -> dd-mm-yyyy');

var elBarcode = { tipe: 'barcode', bind: 'sku', konten: 'X' };
t.eq(n.nilaiElemen(elBarcode, { sku: 'INX1033-6' }, {}).teks, 'INX1033-6', 'bind sku');
t.eq(n.nilaiElemen(elBarcode, null, {}).teks, 'X', 'tanpa data -> konten fallback');
var r1 = n.nilaiElemen(elBarcode, { lain: 'a' }, {});
t.eq(r1.kosong, true, 'kolom kosong -> flag kosong');

var elTxt = { tipe: 'text', bind: '', konten: 'Batre', prefix: '[', suffix: ']' };
t.eq(n.nilaiElemen(elTxt, null, {}).teks, '[Batre]', 'prefix/suffix text');
t.eq(n.nilaiElemen(elTxt, null, { no: 3 }).teks, '[Batre]', 'prefix bukan utk #no');

var elSerial = { tipe: 'serial', format: '{n:3}', prefix: '', suffix: '' };
t.eq(n.nilaiElemen(elSerial, null, { serial: 7 }).teks, '007', 'serial ctx');
var elTanggal = { tipe: 'tanggal', format: 'DD-MM-YY' };
t.eq(n.nilaiElemen(elTanggal, null, { tanggal: d }).teks, '09-10-26', 'tanggal ctx');

var elBindBaris = { tipe: 'text', bind: '#baris', konten: '' };
t.eq(n.nilaiElemen(elBindBaris, null, { no: 12 }).teks, '12', 'bind #baris');
var elBindSerial = { tipe: 'text', bind: '#serial', format: '{n:4}' };
t.eq(n.nilaiElemen(elBindSerial, null, { serial: 5 }).teks, '0005', 'bind #serial');
t.selesai('nilai.test');
