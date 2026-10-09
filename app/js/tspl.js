/* tspl.js — generator perintah TSPL (satu-satunya tempat emit perintah). UMD browser+node.
   Referensi: TSPL/TSPL2 manual (SIZE/GAP/CLS/TEXT/BARCODE/QRCODE/BAR/BOX/BITMAP/PRINT/DENSITY/SPEED...). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./units.js'), require('./nilai.js'));
  } else {
    root.CL = root.CL || {};
    root.CL.tspl = factory(root.CL.units, root.CL.nilai);
  }
})(typeof self !== 'undefined' ? self : this, function (units, nilai) {
  'use strict';

  var CRLF = '\r\n';

  // Escape untuk string di perintah TSPL: kutip ganda diganti kutip tunggal (TSPL tanpa escape standar).
  function esc(s) { return String(s).replace(/"/g, "'"); }

  function dimensi(tpl) {
    var L = tpl.label;
    var kolom = Math.max(1, parseInt(L.kolom, 10) || 1);
    var mediaW = L.mediaWmm || (kolom * L.wmm + (kolom - 1) * (L.gapXmm || 0));
    return {
      wDots: units.mm2dots(L.wmm, L.dpi), hDots: units.mm2dots(L.hmm, L.dpi),
      mediaDots: units.mm2dots(mediaW, L.dpi), kolom: kolom, mediaWmm: mediaW
    };
  }

  function header(tpl) {
    var L = tpl.label;
    var d = dimensi(tpl);
    var baris = [];
    baris.push('SIZE ' + units.fmt(d.mediaWmm) + ' mm,' + units.fmt(L.hmm) + ' mm');
    if (L.sensor === 'bline') baris.push('BLINE ' + units.fmt(L.gapYmm) + ' mm,0 mm');
    else if (L.sensor === 'none') baris.push('GAP 0 mm,0 mm');
    else baris.push('GAP ' + units.fmt(L.gapYmm) + ' mm,0 mm');
    baris.push('DIRECTION ' + (parseInt(L.direction, 10) || 0));
    baris.push('CODEPAGE ' + (parseInt(L.codepage, 10) || 1252));
    baris.push('DENSITY ' + (parseInt(L.density, 10) || 8));
    baris.push('SPEED ' + (parseInt(L.speed, 10) || 3));
    if (L.offsetmm) baris.push('OFFSET ' + units.fmt(L.offsetmm) + ' mm');
    return baris;
  }

  // x dots utk kolom ke-idx (0-based) + x elemen (mm)
  function xDots(L, kolIdx, xmm) {
    var pitch = Number(L.wmm) + (Number(L.gapXmm) || 0);
    return units.mm2dots((Number(L.x0mm) || 0) + kolIdx * pitch + Number(xmm), L.dpi);
  }
  function yDots(L, ymm) { return units.mm2dots(Number(ymm), L.dpi); }

  // Word-wrap sederhana memakai estimasi lebar karakter font TSPL.
  function bungkus(ln, font, xmul, maxDots) {
    var cw = units.fontDots(font)[0] * (xmul || 1);
    var maxCh = Math.max(1, Math.floor(maxDots / cw));
    var kata = String(ln).split(' ');
    var baris = [], kini = '';
    kata.forEach(function (k) {
      while (k.length > maxCh) {
        if (kini) { baris.push(kini); kini = ''; }
        baris.push(k.substr(0, maxCh)); k = k.substr(maxCh);
      }
      var coba = kini ? (kini + ' ' + k) : k;
      if (coba.length <= maxCh) kini = coba;
      else { if (kini) baris.push(kini); kini = k; }
    });
    if (kini) baris.push(kini);
    return baris;
  }

  // ---- emitter per tipe elemen (xoff = dots kolom) ----
  function perintahTeks(L, el, teks, xoff) {
    var font = el.font || '2', xmul = parseInt(el.xmul, 10) || 1, ymul = parseInt(el.ymul, 10) || 1;
    var rot = parseInt(el.rot, 10) || 0;
    var y0 = yDots(L, el.ymm);
    var out = [];
    if (teks === '') return out;
    var lines = String(teks).split('\n');
    if (el.wrap && el.wmm) {
      var maks = units.mm2dots(el.wmm, L.dpi);
      var hasil = [];
      lines.forEach(function (ln) { hasil = hasil.concat(bungkus(ln, font, xmul, maks)); });
      lines = hasil;
    }
    var lineH = units.teksTinggiDots(font, ymul);
    var maksDots = el.wmm ? units.mm2dots(el.wmm, L.dpi) : 0;
    lines.forEach(function (ln, i) {
      if (ln === '') return;
      var x = xoff;
      if (maksDots && (el.align === 'center' || el.align === 'right')) {
        var gap = Math.max(0, maksDots - units.teksLebarDots(ln, font, xmul));
        x = xoff + (el.align === 'center' ? Math.round(gap / 2) : gap);
      }
      var y = y0 + i * lineH;
      out.push('TEXT ' + x + ',' + y + ',"' + font + '",' + rot + ',' + xmul + ',' + ymul + ',"' + esc(ln) + '"');
    });
    return out;
  }

  function perintahBarkode(L, el, teks, xoff) {
    var h = units.mm2dots(el.hmm, L.dpi);
    return ['BARCODE ' + xoff + ',' + yDots(L, el.ymm) + ',"' + el.sim + '",' + h + ',' +
      (el.hri ? 1 : 0) + ',' + (parseInt(el.rot, 10) || 0) + ',' +
      (parseInt(el.narrow, 10) || 1) + ',' + (parseInt(el.wide, 10) || 2) + ',"' + esc(teks) + '"'];
  }

  function perintahQR(L, el, teks, xoff) {
    return ['QRCODE ' + xoff + ',' + yDots(L, el.ymm) + ',' + el.ecc + ',' +
      (parseInt(el.cell, 10) || 2) + ',' + (el.mode || 'A') + ',' + (parseInt(el.rot, 10) || 0) + ',"' + esc(teks) + '"'];
  }

  function perintahGambar(L, el, xoff) {
    var bm = el._bitmap;
    if (!bm || !bm.hex) throw new Error('Gambar belum disiapkan (bitmap kosong) — buka & simpan ulang elemen gambar');
    return ['BITMAP ' + xoff + ',' + yDots(L, el.ymm) + ',' + bm.wb + ',' + bm.h + ',0,"' + bm.hex + '"'];
  }

  function perintahGaris(L, el, xoff) {
    var w = Math.max(1, units.mm2dots(el.wmm, L.dpi));
    var h = Math.max(1, units.mm2dots(el.hmm, L.dpi));
    return ['BAR ' + xoff + ',' + yDots(L, el.ymm) + ',' + w + ',' + h];
  }

  function perintahKotak(L, el, xoff) {
    var x1 = xoff, y1 = yDots(L, el.ymm);
    var x2 = xoff + units.mm2dots(el.wmm, L.dpi), y2 = yDots(L, el.ymm) + units.mm2dots(el.hmm, L.dpi);
    if (el.isi) return ['BAR ' + x1 + ',' + y1 + ',' + (x2 - x1) + ',' + (y2 - y1)];
    return ['BOX ' + x1 + ',' + y1 + ',' + x2 + ',' + y2 + ',' + (parseInt(el.tebal, 10) || 1)];
  }

  /*
    genLabel(tpl, baris, ctx, kolIdx) -> {perintah:[], peringatan:[]}
    ctx = {no, serial, tanggal}
  */
  function genLabel(tpl, baris, ctx, kolIdx) {
    var L = tpl.label;
    var perintah = [], peringatan = [];
    tpl.elements.forEach(function (el) {
      var n = nilai.nilaiElemen(el, baris, ctx);
      if (n.kosong) {
        peringatan.push('Kolom "' + el.bind + '" kosong di baris #' + ctx.no);
      }
      var xoff = xDots(L, kolIdx || 0, el.xmm);
      switch (el.tipe) {
        case 'text': case 'serial': case 'tanggal':
          perintah = perintah.concat(perintahTeks(L, el, n.teks, xoff)); break;
        case 'barcode':
          if (n.teks !== '') perintah = perintah.concat(perintahBarkode(L, el, n.teks, xoff));
          break;
        case 'qr':
          if (n.teks !== '') perintah = perintah.concat(perintahQR(L, el, n.teks, xoff));
          break;
        case 'gambar':
          perintah = perintah.concat(perintahGambar(L, el, xoff)); break;
        case 'garis':
          perintah = perintah.concat(perintahGaris(L, el, xoff)); break;
        case 'kotak':
          perintah = perintah.concat(perintahKotak(L, el, xoff)); break;
        default:
          peringatan.push('Tipe elemen tidak dikenal: ' + el.tipe); break;
      }
    });
    return { perintah: perintah, peringatan: peringatan };
  }

  // Ekspansi baris -> daftar stiker (kopi per baris).
  function daftarStiker(barisList, opsi) {
    opsi = opsi || {};
    var out = [];
    barisList.forEach(function (b, idx) {
      var kopi = Math.max(1, parseInt(b && b.__kopi, 10) || parseInt(opsi.kopi, 10) || 1);
      for (var j = 0; j < kopi; j++) out.push({ baris: b, no: idx + 1 });
    });
    return out;
  }

  /*
    genJob(tpl, barisList, opsi) -> {teks, jumlahLabel, jumlahBarisKertas, peringatan}
    opsi: {kopi=1, serialMulai=1, serialLangkah=1, tanggal=new Date(), modeBaris='pack'|'sama'}
      pack = 3 baris data berbeda per baris kertas (utk roll multi-kolom)
      sama = tiap baris data dicetak penuh 1 baris kertas (label sama di semua kolom)
  */
  function genJob(tpl, barisList, opsi) {
    opsi = opsi || {};
    barisList = barisList || [];
    var L = tpl.label;
    var d = dimensi(tpl);
    var kolom = d.kolom;
    var stiker = daftarStiker(barisList, opsi);
    var mulai = parseInt(opsi.serialMulai, 10) || 1;
    var langkah = parseInt(opsi.serialLangkah, 10) || 1;
    var tanggal = opsi.tanggal instanceof Date ? opsi.tanggal : new Date();
    var mode = opsi.modeBaris === 'sama' ? 'sama' : 'pack';

    var blok = [], peringatan = [], sn = mulai, totalStiker = 0;

    function emitSatu(st, kolIdx) {
      var r = genLabel(tpl, st.baris, { no: st.no, serial: sn, tanggal: tanggal }, kolIdx);
      sn += langkah; totalStiker++;
      r.peringatan.forEach(function (p) { if (peringatan.indexOf(p) === -1) peringatan.push(p); });
      return r.perintah;
    }

    if (mode === 'sama') {
      stiker.forEach(function (st) {
        var cmd = ['CLS'];
        for (var k = 0; k < kolom; k++) cmd = cmd.concat(emitSatu(st, k));
        cmd.push('PRINT 1,1');
        blok.push(cmd.join(CRLF));
      });
    } else {
      for (var i = 0; i < stiker.length; i += kolom) {
        var grp = stiker.slice(i, i + kolom);
        var cmd2 = ['CLS'];
        grp.forEach(function (st, k) { cmd2 = cmd2.concat(emitSatu(st, k)); });
        cmd2.push('PRINT 1,1');
        blok.push(cmd2.join(CRLF));
      }
    }

    var teks = header(tpl).join(CRLF) + CRLF + blok.join(CRLF) + CRLF;
    return {
      teks: teks, jumlahLabel: totalStiker, jumlahBarisKertas: blok.length,
      peringatan: peringatan.slice(0, 40)
    };
  }

  // Satu label contoh (header + 1 blok) utk tab TSPL / tes.
  function genContoh(tpl, baris, ctx) {
    var r = genLabel(tpl, baris || null, Object.assign({ no: 1, serial: 1, tanggal: new Date() }, ctx || {}), 0);
    var teks = header(tpl).join(CRLF) + CRLF + ['CLS'].concat(r.perintah).concat(['PRINT 1,1']).join(CRLF) + CRLF;
    return { teks: teks, peringatan: r.peringatan };
  }

  return {
    CRLF: CRLF, header: header, dimensi: dimensi, xDots: xDots, yDots: yDots,
    bungkus: bungkus, genLabel: genLabel, genJob: genJob, genContoh: genContoh,
    daftarStiker: daftarStiker, esc: esc
  };
});
