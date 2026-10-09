'use strict';
var t = require('./_util.js');
var B = require('../js/transport/bridge.js');

console.log('== transport.test ==');

// --- konversi teks -> bytes (UTF-8) ---
t.eq(B.teksKeBytes('ABC').length, 3, 'ASCII 3 char = 3 byte');
t.eq(B.teksKeBytes('é').length, 2, 'é = 2 byte');
t.eq(B.teksKeBytes('→').length, 3, 'panah = 3 byte');
t.eq(B.teksKeBytes('🔥').length, 4, 'emoji = 4 byte');
t.eq(B.teksKeBytes('SIZE 40 mm\r\nPRINT 1,1').length, 21, 'TSPL pendek = 21 byte');

// --- base64 (harus sama dengan Buffer base64 node) ---
var teks = 'TEXT 12,12,"2",0,1,1,"Café →"\r\nPRINT 1,1\r\n';
t.eq(B.b64(teks), Buffer.from(teks, 'utf8').toString('base64'), 'b64 = base64 node');

// --- validasi paket ---
t.eq(B.cekPaket({ mode: 'tcp', host: '192.168.1.50', data_b64: 'x' }).length, 0, 'paket tcp sah');
t.eq(B.cekPaket({ mode: 'spool', printer: 'BP-TD110', data_b64: 'x' }).length, 0, 'paket spool sah');
t.ok(B.cekPaket({ mode: 'bluetooth', data_b64: 'x' }).length > 0, 'mode ngawur ditolak');
t.ok(B.cekPaket({ mode: 'tcp', host: '  ', data_b64: 'x' }).length > 0, 'IP kosong ditolak');
t.ok(B.cekPaket({ mode: 'spool', printer: '', data_b64: 'x' }).length > 0, 'printer kosong ditolak');
t.ok(B.cekPaket({ mode: 'tcp', host: '1.2.3.4' }).length > 0, 'data kosong ditolak');
t.ok(B.cekPaket(null).length > 0, 'paket null ditolak');
t.eq(B.cekPaket({ mode: 'file', data_b64: 'x' }).length, 0, 'mode file tidak butuh host');

t.selesai('transport.test');