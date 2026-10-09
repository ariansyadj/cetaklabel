/* simulator.js — render perintah TSPL jadi kanvas (browser-only), supaya user bisa
   Melihat hasil cetakan SEBELUM dikirim ke printer. Pakai CL.sim.parse (fungsi murni). */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  var R = CL.simulator = {};

  var MAP_SIM = { '128': 'CODE128', '39': 'CODE39', '93': 'CODE93', 'EAN13': 'EAN13', 'EAN8': 'EAN8', 'UPCA': 'UPC', 'UPCE': 'UPC', 'ITF': 'ITF', 'CODABAR': 'codabar' };

  function kanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Gambar satu blok (satu label) pada canvas;dots printer = px.
  R.blokKeCanvas = function (blok, header, dpm, opts) {
    opts = opts || {};
    var wDots = Math.round(header.wmm * dpm), hDots = Math.round(header.hmm * dpm);
    var c = kanvas(wDots, hDots);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, wDots, hDots);
    var peringatan = [];
    blok.forEach(function (p) {
      var a = p.args.map(function (x) { return x.v; });
      var x = parseFloat(a[0]) || 0, y = parseFloat(a[1]) || 0;
      ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
      try {
        if (p.cmd === 'TEXT') {
          var font = a[2] || '2';
          var FD = CL.units.fontDots(font);
          var rot = parseInt(a[3], 10) || 0;
          var xm = parseFloat(a[4]) || 1, ym = parseFloat(a[5]) || 1;
          var isi = a[6] || '';
          var lineH = FD[1] * ym, charW = FD[0] * xm;
          ctx.save();
          ctx.translate(Math.round(x), Math.round(y));
          if (rot) {
            if (rot === 90 || rot === 270) ctx.translate(0, rot === 90 ? Math.round(x) : -Math.round(x));
            ctx.rotate(rot * Math.PI / 180);
          }
          ctx.font = Math.round(lineH * 0.92) + 'px ui-monospace, Menlo, Consolas, monospace';
          ctx.textBaseline = 'top';
          // Gambar PER KARAKTER pada posisi dot eksak — meniru font titik printer,
          // bukan mengandalkan lebar glyph font (bikin melebar/menyempit).
          String(isi).split('\n').forEach(function (ln, li) {
            for (var ci = 0; ci < ln.length; ci++) {
              ctx.fillText(ln.charAt(ci), Math.round(ci * charW), Math.round(li * lineH));
            }
          });
          ctx.restore();
        } else if (p.cmd === 'BARCODE') {
          var tipe = MAP_SIM[a[2]] || 'CODE128';
          var tinggi = parseFloat(a[3]) || 40;
          var hri = a[4] === '1';
          var lebar = parseFloat(a[6]) || 2;
          var tmp = kanvas(10, 10);
          JsBarcode(tmp, a[8] || '', {
            format: tipe, width: Math.max(1, lebar), height: Math.max(8, tinggi),
            displayValue: hri, fontSize: 14, margin: 0, textMargin: 1, font: 'monospace', background: '#fff', lineColor: '#000'
          });
          ctx.drawImage(tmp, x, y);
        } else if (p.cmd === 'QRCODE') {
          var q = qrcode(0, a[2] || 'M');
          q.addData(a[6] || '');
          q.make();
          var n = q.getModuleCount(), cell = Math.max(1, parseInt(a[3], 10) || 2);
          ctx.fillStyle = '#fff'; ctx.fillRect(x, y, n * cell, n * cell);
          ctx.fillStyle = '#000';
          for (var r = 0; r < n; r++) for (var cc = 0; cc < n; cc++)
            if (q.isDark(r, cc)) ctx.fillRect(x + cc * cell, y + r * cell, cell, cell);
        } else if (p.cmd === 'BAR') {
          ctx.fillRect(x, y, parseFloat(a[2]) || 1, parseFloat(a[3]) || 1);
        } else if (p.cmd === 'BOX') {
          var t = Math.max(1, parseFloat(a[4]) || 1);
          ctx.lineWidth = t;
          ctx.strokeRect(x + t / 2, y + t / 2, (parseFloat(a[2]) || 0) - t, (parseFloat(a[3]) || 0) - t);
        } else if (p.cmd === 'BITMAP') {
          var wb = parseInt(a[2], 10) || 1, hh = parseInt(a[3], 10) || 1, hex = a[5] || '';
          ctx.fillStyle = '#fff'; ctx.fillRect(x, y, wb * 8, hh);
          ctx.fillStyle = '#000';
          for (var by = 0; by < hh; by++) {
            for (var bx = 0; bx < wb; bx++) {
              var byte = parseInt(hex.substr((by * wb + bx) * 2, 2), 16);
              if (isNaN(byte)) continue;
              for (var bit = 0; bit < 8; bit++) {
                var dark = ((byte >> (7 - bit)) & 1) === 0; // TSPL: bit 0 = hitam
                if (dark) ctx.fillRect(x + bx * 8 + bit, y + by, 1, 1);
              }
            }
          }
        } else {
          peringatan.push('Perintah tak dikenal: ' + p.cmd);
        }
      } catch (e) {
        peringatan.push(p.cmd + ': ' + (e && e.message ? e.message : 'gagal digambar'));
      }
    });
    return { canvas: c, peringatan: peringatan };
  };

  /*
    R.jalankan(teksTSpl, dpi, maksLabel) -> { header, kanvas:[canvas], label, peringatan }
  */
  R.jalankan = function (teks, dpi, maksLabel) {
    var p = CL.sim.parse(teks);
    var dpm = dpi === 300 ? 11.8 : 8;
    var maks = Math.max(1, parseInt(maksLabel, 10) || 24);
    var hasil = { header: p.header, kanvas: [], label: p.blok.length, peringatan: [] };
    p.blok.slice(0, maks).forEach(function (blok) {
      var r = R.blokKeCanvas(blok, p.header, dpm);
      hasil.kanvas.push(r.canvas);
      r.peringatan.forEach(function (x) { hasil.peringatan.push(x); });
    });
    if (p.blok.length > maks) hasil.peringatan.push('Menampilkan ' + maks + ' dari ' + p.blok.length + ' label (batas tampilan).');
    return hasil;
  };
})(typeof window !== 'undefined' ? window : globalThis);