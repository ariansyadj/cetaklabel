/* nilai.js — resolusi nilai teks elemen: bind kolom, prefix/suffix, serial, tanggal. UMD browser+node. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else { root.CL = root.CL || {}; root.CL.nilai = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function pad(n, w) {
    var s = String(Math.abs(Math.trunc(n)));
    while (s.length < w) s = '0' + s;
    return (n < 0 ? '-' : '') + s;
  }

  // format serial: "SN-{n:5}" / "{n}" / "5" (pad saja) / "" -> angka polos
  function fmtSerial(n, format) {
    var f = (format === undefined || format === null || format === '') ? '{n}' : String(format);
    if (/\{n(?::(\d+))?\}/.test(f)) {
      return f.replace(/\{n(?::(\d+))?\}/g, function (_, w) { return pad(n, w ? parseInt(w, 10) : 0); });
    }
    if (/^\d+$/.test(f)) return pad(n, parseInt(f, 10)); // "5" = pad 5
    return String(n);
  }

  // Token tanggal: YYYY MM DD YY HH mm ss. mm = menit (TSPL-style konsisten dgn contoh umum).
  function fmtTanggal(format, tgl) {
    var d = tgl instanceof Date ? tgl : new Date();
    var p = function (x, w) { return pad(x, w); };
    var map = {
      'YYYY': String(d.getFullYear()), 'YY': p(d.getFullYear() % 100, 2),
      'MM': p(d.getMonth() + 1, 2), 'DD': p(d.getDate(), 2),
      'HH': p(d.getHours(), 2), 'mm': p(d.getMinutes(), 2), 'ss': p(d.getSeconds(), 2)
    };
    return String(format || 'DD-MM-YYYY').replace(/YYYY|YY|MM|DD|HH|mm|ss/g, function (t) { return map[t]; });
  }

  // Nilai dari baris data (Excel) utk sebuah kolom. String aman; Date -> dd-mm-yyyy.
  function dariBaris(baris, kolom) {
    if (!baris || kolom === undefined || kolom === null) return '';
    var v = baris[kolom];
    if (v === undefined || v === null) return '';
    if (v instanceof Date) {
      var d = v;
      return pad(d.getDate(), 2) + '-' + pad(d.getMonth() + 1, 2) + '-' + d.getFullYear();
    }
    return String(v);
  }

  /*
    nilaiElemen(el, baris, ctx) -> {teks, kosong}
    ctx = {no, serial, tanggal}  (no: nomor baris 1-based; serial: nomor urut label; tanggal: Date)
    Aturan:
      - el.bind === '#serial' -> fmtSerial(ctx.serial, el.format)
      - el.bind === '#baris'  -> String(ctx.no)
      - el.bind lainnya       -> dariBaris(baris, el.bind)
      - tipe serial          -> fmtSerial(ctx.serial, el.format)
      - tipe tanggal          -> fmtTanggal(el.format, ctx.tanggal)
      - lainnya               -> el.konten (fallback desain)
      - prefix/suffix hanya utk tipe text (dan serial/tanggal bila diisi)
  */
  function nilaiElemen(el, baris, ctx) {
    ctx = ctx || {};
    var teks = '', kosong = false;

    if (el.bind === '#serial') teks = fmtSerial(ctx.serial || 1, el.format);
    else if (el.bind === '#baris') teks = String(ctx.no || 1);
    else if (el.bind) {
      if (baris == null) teks = (el.konten === undefined || el.konten === null) ? '' : String(el.konten);
      else {
        var v = dariBaris(baris, el.bind);
        if (v === '') kosong = true; // kolom kosong di data
        teks = v || '';
      }
    } else if (el.tipe === 'serial') teks = fmtSerial(ctx.serial || 1, el.format);
    else if (el.tipe === 'tanggal') teks = fmtTanggal(el.format, ctx.tanggal);
    else teks = (el.konten === undefined || el.konten === null) ? '' : String(el.konten);

    if ((el.tipe === 'text' || el.tipe === 'serial' || el.tipe === 'tanggal') && !kosong) {
      teks = (el.prefix || '') + teks + (el.suffix || '');
    }
    return { teks: teks, kosong: kosong };
  }

  return { pad: pad, fmtSerial: fmtSerial, fmtTanggal: fmtTanggal, dariBaris: dariBaris, nilaiElemen: nilaiElemen };
});
