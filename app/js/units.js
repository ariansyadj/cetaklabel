/* units.js — konversi mm<->dots + tabel font TSPL. UMD: jalan di browser (window.CL.units) & node (require). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else { root.CL = root.CL || {}; root.CL.units = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Konversi inti. PENTING: 203 dpi = 8 dot/mm PERSIS (203,2 dpi nominal);
  // 300 dpi = 11,8 dot/mm (bulatkan di akhir). Jangan pakai dpi/25.4 mentah utk 203.
  function dpm(dpi) {
    dpi = Number(dpi);
    if (dpi === 203) return 8;
    if (dpi === 300) return 11.8;
    return dpi / 25.4;
  }
  function mm2dots(mm, dpi) { return Math.round(Number(mm) * dpm(dpi)); }
  function dots2mm(dots, dpi) { return Number(dots) / dpm(dpi); }

  // Tabel font built-in TSPL (lebar x tinggi, dots, skala 1x).
  // Nilai ini APROKSIMASI untuk preview/estimasi — verifikasi final via tes cetak fisik.
  var FONT = {
    '0': [8, 12], '1': [12, 20], '2': [16, 24], '3': [24, 32],
    '4': [32, 48], '5': [48, 64], '6': [16, 16], '7': [16, 20], '8': [24, 28]
  };
  function fontDots(nama) { return FONT[String(nama)] || FONT['2']; }
  function teksLebarDots(s, font, xmul) { return String(s).length * fontDots(font)[0] * (xmul || 1); }
  function teksTinggiDots(font, ymul) { return fontDots(font)[1] * (ymul || 1); }

  // Format angka rapi utk perintah TSPL: 2 desimal max, buang nol ekor.
  function fmt(n) { var v = Math.round(Number(n) * 100) / 100; return String(v); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  return {
    mm2dots: mm2dots, dots2mm: dots2mm, dpm: dpm, FONT: FONT, fontDots: fontDots,
    teksLebarDots: teksLebarDots, teksTinggiDots: teksTinggiDots,
    fmt: fmt, clamp: clamp
  };
});
