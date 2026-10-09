/* sim.js — simulator TSPL: ubah perintah TSPL jadi gambar (seperti yang akan dilihat printer).
   Parser = fungsi murni (bisa diuji di node, lihat tests/sim.test.js). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else { root.CL = root.CL || {}; root.CL.sim = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // "105 mm" / "4 in" / "40" → milimeter (tanpa satuan = inci, mengikuti TSPL)
  function keMm(s) {
    s = String(s).trim();
    var n = parseFloat(s);
    if (!isFinite(n)) return 0;
    if (/mm$/i.test(s)) return n;
    return n * 25.4; // inci
  }

  // Pisahkan argumen koma, hormati tanda kutip ("isi teks, dengan koma")
  function pisahArgumen(rest) {
    var out = [], kini = '', dlmKutip = false, adaKutip = false;
    for (var i = 0; i < rest.length; i++) {
      var c = rest[i];
      if (c === '"') {
        dlmKutip = !dlmKutip;
        adaKutip = true;
        continue;
      }
      if (c === ',' && !dlmKutip) {
        out.push({ v: kini.trim(), q: adaKutip });
        kini = ''; adaKutip = false;
        continue;
      }
      kini += c;
    }
    out.push({ v: kini.trim(), q: adaKutip });
    return out;
  }

  /*
    parse(teksTSPL) -> { header: {wmm, hmm, gap, codepage, density, speed, direction, offset},
                         blok: [ [ {cmd, args:[{v,q}]} ], ... ] }
  */
  function parse(teks) {
    var header = { wmm: 0, hmm: 0, gap: 0, codepage: 1252, density: 8, speed: 3, direction: 1, offset: 0 };
    var blok = [], sekarang = null;
    String(teks == null ? '' : teks).split(/\r\n|\r|\n/).forEach(function (baris) {
      var b = baris.trim();
      if (!b) return;
      var m = b.match(/^([A-Z]+)\s*(.*)$/);
      if (!m) return;
      var cmd = m[1], rest = m[2];
      var a;
      if (cmd === 'SIZE') {
        a = pisahArgumen(rest);
        header.wmm = keMm(a[0].v);
        header.hmm = keMm(a[1] ? a[1].v : '0');
        return;
      }
      if (cmd === 'GAP' || cmd === 'BLINE') { header.gap = keMm(pisahArgumen(rest)[0].v); return; }
      if (cmd === 'CODEPAGE') { header.codepage = parseInt(pisahArgumen(rest)[0].v, 10) || 1252; return; }
      if (cmd === 'DENSITY') { header.density = parseInt(pisahArgumen(rest)[0].v, 10) || 0; return; }
      if (cmd === 'SPEED') { header.speed = parseInt(pisahArgumen(rest)[0].v, 10) || 0; return; }
      if (cmd === 'DIRECTION') { header.direction = parseInt(pisahArgumen(rest)[0].v, 10) || 0; return; }
      if (cmd === 'OFFSET') { header.offset = keMm(pisahArgumen(rest)[0].v); return; }
      if (cmd === 'SET') return; // opsi printer, tak digambar
      if (cmd === 'CLS') { sekarang = []; blok.push(sekarang); return; }
      if (cmd === 'PRINT') { if (sekarang) sekarang.cetak = rest; return; }
      if (!sekarang) { sekarang = []; blok.push(sekarang); }
      sekarang.push({ cmd: cmd, args: pisahArgumen(rest) });
    });
    return { header: header, blok: blok.filter(function (b) { return b && b.length; }) };
  }

  return { keMm: keMm, pisahArgumen: pisahArgumen, parse: parse };
});