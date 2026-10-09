/* model.js — skema template, factory elemen, validasi, presets. UMD. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./units.js'), require('./nilai.js'));
  } else {
    root.CL = root.CL || {};
    root.CL.model = factory(root.CL.units, root.CL.nilai);
  }
})(typeof self !== 'undefined' ? self : this, function (units, nilai) {
  'use strict';

  var VERSI = 1;
  var uidN = 0;
  function uid(pfx) { uidN++; return (pfx || 'e') + Date.now().toString(36) + uidN.toString(36); }

  var TIPE_ELEMEN = ['text', 'barcode', 'qr', 'gambar', 'garis', 'kotak', 'serial', 'tanggal'];
  var SIM_BARKODE = ['128', '39', '93', 'EAN13', 'EAN8', 'UPCA', 'UPCE', 'ITF', 'CODABAR'];

  function labelDefault() {
    return {
      wmm: 33, hmm: 19, gapYmm: 3, sensor: 'gap',
      kolom: 3, gapXmm: 3, x0mm: 0, mediaWmm: 105,
      dpi: 203, direction: 1, density: 8, speed: 3, offsetmm: 0, codepage: 1252
    };
  }

  // ---- factory elemen ----
  function elemenBaru(tipe, xmm, ymm) {
    var x = (xmm === undefined) ? 1.5 : xmm;
    var y = (ymm === undefined) ? 1.5 : ymm;
    var dasar = { id: uid('e'), tipe: tipe, xmm: x, ymm: y, kunci: false };
    switch (tipe) {
      case 'text':
        return Object.assign(dasar, { wmm: 20, hmm: 3, rot: 0, font: '2', xmul: 1, ymul: 1, align: 'left', konten: 'Teks', bind: '', prefix: '', suffix: '', wrap: false });
      case 'barcode':
        return Object.assign(dasar, { hmm: 6, rot: 0, sim: '128', hri: true, narrow: 1, wide: 2, konten: '12345678', bind: '' });
      case 'qr':
        return Object.assign(dasar, { sizemm: 7, ecc: 'M', cell: 2, mode: 'A', rot: 0, konten: 'QR', bind: '' });
      case 'gambar':
        return Object.assign(dasar, { wmm: 10, hmm: 5, src: '', threshold: 128, dither: false, invert: false });
      case 'garis':
        return Object.assign(dasar, { wmm: 20, hmm: 0.5 });
      case 'kotak':
        return Object.assign(dasar, { wmm: 20, hmm: 10, tebal: 2, isi: false });
      case 'serial':
        return Object.assign(dasar, { wmm: 15, hmm: 2.5, rot: 0, font: '0', xmul: 1, ymul: 1, align: 'left', format: '{n:4}', bind: '', prefix: '', suffix: '' });
      case 'tanggal':
        return Object.assign(dasar, { wmm: 12, hmm: 2.5, rot: 0, font: '0', xmul: 1, ymul: 1, align: 'left', format: 'DD-MM-YY', bind: '', prefix: '', suffix: '' });
    }
    throw new Error('Tipe elemen tidak dikenal: ' + tipe);
  }

  // Kartu tes cetak 60×40 mm — untuk kalibrasi skala, density, dan font.
  function templateKartuTes(nama) {
    var L = labelDefault();
    L.wmm = 60; L.hmm = 40; L.kolom = 1; L.gapXmm = 0; L.mediaWmm = 60; L.density = 8; L.speed = 3;
    var el = [];
    var nom = function (n) { n.id = 'k' + (el.length + 1); return n; };
    // garis ukur horizontal setiap 10 mm + label angka
    for (var x = 0; x <= 50; x += 10) {
      el.push(nom(Object.assign(elemenBaru('garis', x, 37), { wmm: 0.3, hmm: 3 })));
      el.push(nom(Object.assign(elemenBaru('text', x, 33.5), { wmm: 6, hmm: 3, font: '0', align: 'left', konten: String(x), bind: '' })));
    }
    // crosshair di tengah
    el.push(nom(Object.assign(elemenBaru('garis', 30, 0), { wmm: 40, hmm: 0.3 })));
    el.push(nom(Object.assign(elemenBaru('garis', 0, 20), { wmm: 0.3, hmm: 40 })));
    el.push(nom(Object.assign(elemenBaru('garis', 0, 0), { wmm: 0.8, hmm: 0.8 })));  // origin marker
    // teks berbagai ukuran
    ['0', '1', '2', '3'].forEach(function (f, i) {
      el.push(nom(Object.assign(elemenBaru('text', 1, 1 + i * 5.5), { wmm: 30, hmm: 5, font: f, konten: 'Font ' + f + ' — 0123456789', bind: '' })));
    });
    // barcode + QR
    el.push(nom(Object.assign(elemenBaru('barcode', 1, 24), { hmm: 8, sim: '128', narrow: 1, hri: true, konten: 'INX1033-6', bind: '' })));
    el.push(nom(Object.assign(elemenBaru('barcode', 26, 24), { hmm: 8, sim: 'EAN13', narrow: 2, hri: true, konten: '400638133393', bind: '' })));
    el.push(nom(Object.assign(elemenBaru('qr', 45, 24), { sizemm: 8, cell: 3, ecc: 'M', konten: 'TEST', bind: '' })));
    return { v: VERSI, id: uid('tpl'), name: nama || 'Kartu Tes Cetak 60×40', label: L, elements: el, bindings: {} };
  }

  // ---- template bawaan (preset iNOX: roll 33x19 3 line) ----
  function templateBaru(nama) {
    var t = { v: VERSI, id: uid('tpl'), name: nama || 'Label SKU iNOX 33×19 (3 line)', label: labelDefault(), elements: [], bindings: {} };
    t.elements = [
      Object.assign(elemenBaru('text', 1.5, 0.8), { id: 'e1', wmm: 30, font: '1', konten: 'Battery iPhone 13', bind: 'nama' }),
      Object.assign(elemenBaru('text', 1.5, 3.4), { id: 'e2', wmm: 22, font: '0', konten: 'LF PP', bind: 'varian' }),
      Object.assign(elemenBaru('barcode', 1.5, 5.6), { id: 'e3', hmm: 6.2, narrow: 1, hri: true, konten: 'INX1033-6', bind: 'sku' }),
      Object.assign(elemenBaru('qr', 25, 5.6), { id: 'e4', sizemm: 6, cell: 2, ecc: 'M', konten: 'INX1033-6', bind: 'sku' })
    ];
    t.bindings = { sku: 'SKU', nama: 'Produk', varian: 'Varian' };
    return t;
  }

  function template40x30(nama) {
    var t = { v: VERSI, id: uid('tpl'), name: nama || 'Label umum 40×30', label: labelDefault(), elements: [], bindings: {} };
    t.label.wmm = 40; t.label.hmm = 30; t.label.kolom = 1; t.label.mediaWmm = 40; t.label.gapXmm = 0;
    t.elements = [
      Object.assign(elemenBaru('text', 2, 1.5), { id: 'e1', wmm: 36, font: '2', konten: 'Nama Produk', bind: 'nama' }),
      Object.assign(elemenBaru('text', 2, 5.5), { id: 'e2', wmm: 36, font: '1', konten: 'Varian', bind: 'varian' }),
      Object.assign(elemenBaru('barcode', 2, 9), { id: 'e3', hmm: 10, narrow: 2, hri: true, konten: 'INX1033-6', bind: 'sku' }),
      Object.assign(elemenBaru('qr', 30, 9), { id: 'e4', sizemm: 9, cell: 4, ecc: 'M', konten: 'INX1033-6', bind: 'sku' })
    ];
    return t;
  }

  // ---- serialisasi ----
  function salin(obj) { return JSON.parse(JSON.stringify(obj)); }

  function migrasi(obj) {
    if (!obj || typeof obj !== 'object') throw new Error('File template tidak valid');
    var t = obj;
    if (!t.v) t.v = 1;
    if (t.v > VERSI) throw new Error('File template versi lebih baru (v' + t.v + ') — perbarui aplikasi');
    t.label = Object.assign(labelDefault(), t.label || {});
    t.elements = Array.isArray(t.elements) ? t.elements : [];
    t.elements.forEach(function (el) {
      var dasar = elemenBaru(el.tipe || el.type || 'text');
      delete el.type;
      Object.assign(el, Object.assign(dasar, el));
      if (!el.id) el.id = uid('e');
    });
    t.bindings = t.bindings || {};
    if (!t.id) t.id = uid('tpl');
    if (!t.name) t.name = 'Tanpa nama';
    return t;
  }

  function dariJSON(str) { return migrasi(JSON.parse(String(str))); }
  function keJSON(tpl) { return JSON.stringify(tpl, null, 2); }

  // ---- validasi template ----
  function cekTpl(tpl) {
    var isu = [];
    var L = tpl.label;
    if (!(L.wmm > 0) || !(L.hmm > 0)) isu.push({ level: 'error', pesan: 'Ukuran label harus lebih dari 0' });
    if (L.dpi !== 203 && L.dpi !== 300) isu.push({ level: 'warning', pesan: 'DPI ' + L.dpi + ' tidak umum (203/300)' });
    if (L.density < 0 || L.density > 15) isu.push({ level: 'warning', pesan: 'Density di luar 0–15' });
    if (L.speed < 1 || L.speed > 5) isu.push({ level: 'warning', pesan: 'Speed di luar 1–5' });
    var kolom = Math.max(1, parseInt(L.kolom, 10) || 1);
    var butuh = kolom * L.wmm + (kolom - 1) * (L.gapXmm || 0);
    if (L.mediaWmm && L.mediaWmm + 0.01 < butuh) isu.push({ level: 'warning', pesan: 'Lebar media ' + L.mediaWmm + ' mm < kebutuhan ' + round2(butuh) + ' mm' });
    tpl.elements.forEach(function (el) {
      if (TIPE_ELEMEN.indexOf(el.tipe) === -1) { isu.push({ level: 'error', pesan: 'Tipe elemen tidak dikenal: ' + el.tipe, elId: el.id }); return; }
      var w = (el.tipe === 'barcode' || el.tipe === 'serial' || el.tipe === 'tanggal' || el.tipe === 'text') ? el.wmm : el.wmm;
      if (el.xmm < -0.01 || el.ymm < -0.01) isu.push({ level: 'warning', pesan: 'Elemen ' + el.id + ' keluar batas (x/y negatif)', elId: el.id });
      if (el.xmm + (w || 0) > L.wmm + 0.05) isu.push({ level: 'warning', pesan: 'Elemen ' + el.id + ' melewati lebar label', elId: el.id });
      if (el.ymm + (el.hmm || 0) > L.hmm + 0.05 && el.tipe !== 'qr' && el.tipe !== 'gambar') isu.push({ level: 'warning', pesan: 'Elemen ' + el.id + ' melewati tinggi label', elId: el.id });
      if (el.tipe === 'barcode' && units.mm2dots(el.hmm, L.dpi) < 20) isu.push({ level: 'warning', pesan: 'Barcode pendek (<20 dots) — sulit discan', elId: el.id });
      if (el.tipe === 'qr' && (el.cell < 1 || el.cell > 10)) isu.push({ level: 'error', pesan: 'QR cell harus 1–10', elId: el.id });
    });
    return isu;
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  // ---- validasi isi barcode ----
  function eanCheckDigit(digits) {
    var s = 0, n = digits.length;
    for (var i = 0; i < n; i++) {
      var d = digits.charCodeAt(i) - 48;
      if (d < 0 || d > 9) return NaN;
      s += ((n - 1 - i) % 2 === 0) ? d * 3 : d;
    }
    return (10 - (s % 10)) % 10;
  }

  /*
    cekKonten(el, teks) -> array {level:'error'|'info', pesan, teksFix?}
    teksFix = saran teks yang sudah diperbaiki (mis. EAN13 + digit cek) bila ada.
  */
  function cekKonten(el, teks) {
    var out = [];
    var s = String(teks == null ? '' : teks);
    if (el.tipe !== 'barcode') return out;
    if (s === '') { out.push({ level: 'error', pesan: 'Isi kosong' }); return out; }
    var sim = el.sim;
    function digitsOnly() { return /^\d+$/.test(s); }
    switch (sim) {
      case 'EAN13':
        if (!digitsOnly()) { out.push({ level: 'error', pesan: 'EAN13 harus angka' }); break; }
        if (s.length === 12) { var c = eanCheckDigit(s); out.push({ level: 'info', pesan: 'Digit cek ditambahkan otomatis: ' + c, teksFix: s + c }); }
        else if (s.length === 13) { var ok = eanCheckDigit(s.substr(0, 12)) === (s.charCodeAt(12) - 48); if (!ok) out.push({ level: 'error', pesan: 'Digit cek EAN13 salah (seharusnya ' + eanCheckDigit(s.substr(0, 12)) + ')' }); }
        else out.push({ level: 'error', pesan: 'EAN13 harus 12–13 digit' });
        break;
      case 'EAN8':
        if (!digitsOnly()) { out.push({ level: 'error', pesan: 'EAN8 harus angka' }); break; }
        if (s.length === 7) { var c8 = eanCheckDigit(s); out.push({ level: 'info', pesan: 'Digit cek ditambahkan otomatis: ' + c8, teksFix: s + c8 }); }
        else if (s.length === 8) { if (eanCheckDigit(s.substr(0, 7)) !== (s.charCodeAt(7) - 48)) out.push({ level: 'error', pesan: 'Digit cek EAN8 salah' }); }
        else out.push({ level: 'error', pesan: 'EAN8 harus 7–8 digit' });
        break;
      case 'UPCA':
        if (!digitsOnly()) { out.push({ level: 'error', pesan: 'UPC-A harus angka' }); break; }
        if (s.length === 11) { out.push({ level: 'info', pesan: 'Digit cek ditambahkan otomatis: ' + eanCheckDigit(s), teksFix: s + eanCheckDigit(s) }); }
        else if (s.length === 12) { if (eanCheckDigit(s.substr(0, 11)) !== (s.charCodeAt(11) - 48)) out.push({ level: 'error', pesan: 'Digit cek UPC-A salah' }); }
        else out.push({ level: 'error', pesan: 'UPC-A harus 11–12 digit' });
        break;
      case 'ITF':
        if (!digitsOnly()) out.push({ level: 'error', pesan: 'ITF harus angka' });
        else if (s.length % 2 !== 0) out.push({ level: 'error', pesan: 'ITF butuh jumlah digit genap' });
        break;
      case '39':
        if (/[a-z]/.test(s)) out.push({ level: 'error', pesan: 'Code39: huruf kecil tidak didukung (pakai huruf besar)', teksFix: s.toUpperCase() });
        if (/[^0-9A-Z\-. $/+%]/.test(s.toUpperCase())) out.push({ level: 'error', pesan: 'Code39: ada karakter tidak didukung' });
        break;
      case 'CODABAR':
        if (!/^[A-Da-d][0-9\-.$:/+]*[A-Da-d]$/.test(s)) out.push({ level: 'error', pesan: 'CODABAR harus diawali/diakhiri A–D' });
        break;
      default:
        // 128/93/UPCE: bebas ASCII
        if (/[\x00-\x1f\x7f]/.test(s)) out.push({ level: 'error', pesan: 'Ada karakter kontrol' });
        break;
    }
    return out;
  }

  // Terapkan saran teksFix pada elemen (utk auto-perbaikan di UI)
  function terapkanTeksFix(el, teksAsli, hasilCek) {
    var fix = hasilCek.filter(function (x) { return x.teksFix; });
    return fix.length ? fix[0].teksFix : teksAsli;
  }

  var PRESETS = [
    { id: 'inox3319', nama: 'iNOX SKU 33×19 · 3 line (roll BP-DTS33193)', buat: function (n) { return templateBaru(n); } },
    { id: 'umum4030', nama: 'Umum 40×30 · 1 line', buat: function (n) { return template40x30(n); } },
    { id: 'kartutes', nama: 'Kartu Tes Cetak 60×40 (kalibrasi)', buat: function (n) { return templateKartuTes(n); } }
  ];

  return {
    VERSI: VERSI, TIPE_ELEMEN: TIPE_ELEMEN, SIM_BARKODE: SIM_BARKODE,
    uid: uid, labelDefault: labelDefault, elemenBaru: elemenBaru,
    templateBaru: templateBaru, template40x30: template40x30, templateKartuTes: templateKartuTes,
    salin: salin, migrasi: migrasi, dariJSON: dariJSON, keJSON: keJSON,
    cekTpl: cekTpl, cekKonten: cekKonten, eanCheckDigit: eanCheckDigit,
    terapkanTeksFix: terapkanTeksFix, PRESETS: PRESETS
  };
});
