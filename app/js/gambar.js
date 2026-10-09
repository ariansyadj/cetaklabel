/* gambar.js — render visual elemen (preview di kanvas, pratinjau 1:1, export canvas).
   Browser-only. Semua elemen digambar pada grid DOT printer lalu di-scale CSS — preview konsisten. */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  var G = CL.gambar = {};
  var U = function () { return CL.units; };
  var MAP_SIM = { '128': 'CODE128', '39': 'CODE39', '93': 'CODE93', 'EAN13': 'EAN13', 'EAN8': 'EAN8', 'UPCA': 'UPC', 'UPCE': 'UPC', 'ITF': 'ITF', 'CODABAR': 'codabar' };

  G._imgCache = {};

  function kanvasBaru(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function kanvasError(pesan) {
    var c = kanvasBaru(120, 24);
    var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#b91c1c'; x.font = '11px sans-serif';
    x.fillText(pesan.slice(0, 26), 2, 14);
    c.__error = pesan;
    return c;
  }

  // Pecah teks jadi baris (wrap opsional) memakai estimasi font TSPL.
  G.barisTeks = function (el, teks, wDots) {
    var lines = String(teks).split('\n');
    if (el.wrap && wDots > 0) {
      var hasil = [];
      lines.forEach(function (ln) { hasil = hasil.concat(CL.tspl.bungkus(ln, el.font || '2', +el.xmul || 1, wDots)); });
      return hasil;
    }
    return lines;
  };

  // Gambar baris teks ke ctx pada grid dots (1 px = 1 dot).
  G.tulisBaris = function (ctx, el, lines, wDots) {
    var font = el.font || '2', xmul = +el.xmul || 1, ymul = +el.ymul || 1;
    var FD = U().fontDots(font);
    var lineH = FD[1] * ymul, charW = FD[0] * xmul;
    var fontPx = Math.max(5, Math.round(lineH * 0.95));
    ctx.font = fontPx + 'px ui-monospace, Menlo, Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    var m = ctx.measureText('M').width || (fontPx * 0.6);
    var sx = charW / m; if (!isFinite(sx) || sx <= 0) sx = 1;
    lines.forEach(function (ln, i) {
      if (ln === '') return;
      var total = U().teksLebarDots(ln, font, xmul);
      var x = 0;
      if (el.align === 'center') x = Math.max(0, (wDots - total) / 2);
      else if (el.align === 'right') x = Math.max(0, wDots - total);
      ctx.save(); ctx.scale(sx, 1);
      ctx.fillText(ln, x / sx, i * lineH + lineH / 2);
      ctx.restore();
    });
  };

  // Barcode -> canvas pada grid dots. Lebar px = narrow (dot), tinggi = mm->dots.
  G.barcodeKeCanvas = function (el, teks, dpi) {
    var fmt = MAP_SIM[el.sim] || 'CODE128';
    var c = document.createElement('canvas');
    try {
      JsBarcode(c, String(teks), {
        format: fmt,
        width: Math.max(1, parseInt(el.narrow, 10) || 1),
        height: Math.max(8, U().mm2dots(el.hmm, dpi)),
        displayValue: !!el.hri,
        fontSize: el.hri ? 13 : 0,
        textMargin: 1, margin: 0, font: 'monospace', background: '#fff', lineColor: '#000'
      });
      return c;
    } catch (e) {
      return kanvasError('barcode: ' + (e && e.message ? e.message : 'data salah'));
    }
  };

  G.qrKeCanvas = function (el, teks) {
    try {
      var dpi = (CL.app && CL.app.S && CL.app.S.tpl) ? CL.app.S.tpl.label.dpi : 203;
      var q = qrcode(0, el.ecc || 'M');
      q.addData(String(teks));
      q.make();
      var n = q.getModuleCount(), cell = Math.max(1, parseInt(el.cell, 10) || 2);
      // Ukuran QR = sizemm (mm) yang TETAP, bukan n*cell (n berubah menurut
      // panjang data -> QR tampak beda ukuran antar baris). sizemm tetap ->
      // modul digambar ke slot dot sizemm, sumber n*cell diskalakan.
      var ukuranDot = el.sizemm ? U().mm2dots(el.sizemm, dpi) : n * cell;
      var modul = kanvasBaru(n * cell, n * cell), mctx = modul.getContext('2d');
      mctx.fillStyle = '#fff'; mctx.fillRect(0, 0, modul.width, modul.height);
      mctx.fillStyle = '#000';
      for (var r = 0; r < n; r++) for (var col = 0; col < n; col++)
        if (q.isDark(r, col)) mctx.fillRect(col * cell, r * cell, cell, cell);
      var c = kanvasBaru(ukuranDot, ukuranDot), ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(modul, 0, 0, ukuranDot, ukuranDot);
      return c;
    } catch (e) {
      return kanvasError('QR: ' + (e && e.message ? e.message : 'data salah'));
    }
  };

  // Gambar -> canvas dots dgn threshold/dither (preview mode cetak).
  G.gambarKeCanvas = function (el, dpi) {
    var w = U().mm2dots(el.wmm, dpi), h = U().mm2dots(el.hmm, dpi);
    var c = kanvasBaru(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    var img = G._imgCache[el.src];
    if (!img) setTimeout(function () { G.pramuatGambar(el.src, null); }, 0);
    if (img) {
      ctx.drawImage(img, 0, 0, w, h);
      try {
        var data = ctx.getImageData(0, 0, w, h);
        var gray = CL.bitmap.grayDariRGBA(data.data, w, h);
        var bits = el.dither ? CL.bitmap.ditherFS(gray, w, h, el.threshold, el.invert) : CL.bitmap.ambang(gray, w, h, el.threshold, el.invert);
        for (var i = 0; i < w * h; i++) {
          var v = bits[i] ? 0 : 255;
          data.data[i * 4] = v; data.data[i * 4 + 1] = v; data.data[i * 4 + 2] = v; data.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(data, 0, 0);
      } catch (e) { /* canvas taint dsb — abaikan */ }
    }
    return c;
  };

  G.pramuatGambar = function (src, cb) {
    if (!src) { cb && cb(); return; }
    if (G._imgCache[src]) { cb && cb(); return; }
    // Daftarkan penunggu — pemanggil ke-2 saat load berjalan WAJIB tetap dipanggil,
    // kalau tidak Promise.all di siapkanGambar gantung selamanya (klik cetak diam).
    var kunci = '__tunggu_' + src;
    G._imgCache[kunci] = G._imgCache[kunci] || [];
    if (cb) G._imgCache[kunci].push(cb);
    if (G._imgCache['__load_' + src]) { return; }
    G._imgCache['__load_' + src] = true;
    var selesai = function () {
      var daftar = G._imgCache[kunci] || [];
      delete G._imgCache[kunci];
      daftar.forEach(function (f) { try { f(); } catch (e) { } });
    };
    var im = new Image();
    im.onload = function () { G._imgCache[src] = im; selesai(); };
    im.onerror = function () { selesai(); };
    im.src = src;
  };

  /*
    elemenDom(el, tpl, ctxData, pxmm) -> DOM node (kelas .isi)
    ctxData = {baris, no, serial, tanggal}; pxmm = css px per mm di layar.
  */
  G.elemenDom = function (el, tpl, ctxData, pxmm) {
    var dpi = tpl.label.dpi, dpm = U().dpm(dpi);
    var scale = pxmm / dpm; // css px per dot
    var n = document.createElement('div');
    n.className = 'isi';
    var cd = ctxData || {};
    var skalaCss = function (c, kiri, atas) {
      c.style.width = Math.round(c.width * scale) + 'px';
      c.style.height = Math.round(c.height * scale) + 'px';
      c.style.left = (kiri || 0) + 'px';
      c.style.top = (atas || 0) + 'px';
      c.style.position = 'absolute';
      n.appendChild(c);
    };
    try {
      switch (el.tipe) {
        case 'text': case 'serial': case 'tanggal': {
          var teks = CL.nilai.nilaiElemen(el, cd.baris, cd).teks;
          var wDots = U().mm2dots(el.wmm || tpl.label.wmm, dpi);
          var lines = G.barisTeks(el, teks, wDots);
          var lebar = wDots;
          lines.forEach(function (ln) { lebar = Math.max(lebar, U().teksLebarDots(ln, el.font || '2', +el.xmul || 1)); });
          var hDots = Math.max(1, lines.length * U().teksTinggiDots(el.font || '2', +el.ymul || 1));
          var c1 = kanvasBaru(lebar, hDots);
          G.tulisBaris(c1.getContext('2d'), el, lines, wDots);
          skalaCss(c1);
          break;
        }
        case 'barcode':
          skalaCss(G.barcodeKeCanvas(el, CL.nilai.nilaiElemen(el, cd.baris, cd).teks, dpi));
          break;
        case 'qr':
          skalaCss(G.qrKeCanvas(el, CL.nilai.nilaiElemen(el, cd.baris, cd).teks));
          break;
        case 'gambar': {
          var cg = G.gambarKeCanvas(el, dpi);
          skalaCss(cg);
          break;
        }
        case 'garis': {
          var d1 = document.createElement('div');
          d1.style.position = 'absolute'; d1.style.inset = '0'; d1.style.background = '#000';
          n.appendChild(d1);
          break;
        }
        case 'kotak': {
          var d2 = document.createElement('div');
          var tebalPx = Math.max(1, U().mm2dots(el.tebal || 1, dpi) * scale);
          d2.style.position = 'absolute'; d2.style.inset = '0';
          if (el.isi) d2.style.background = '#000';
          d2.style.border = tebalPx + 'px solid #000';
          d2.style.boxSizing = 'border-box';
          n.appendChild(d2);
          break;
        }
      }
    } catch (e) {
      var ce = kanvasError('err: ' + e.message);
      skalaCss(ce);
    }
    return n;
  };

  /*
    labelDom(tpl, ctxData, pxPerDot) -> container DOM label (semua elemen).
    Dipakai untuk pratinjau. pxPerDot = css px per dot.
  */
  G.labelDom = function (tpl, ctxData, pxPerDot) {
    var dpm = U().dpm(tpl.label.dpi), pxmm = pxPerDot * dpm;
    var L = document.createElement('div');
    L.className = 'pvLabel';
    L.style.position = 'relative';
    L.style.width = Math.round(U().mm2dots(tpl.label.wmm, tpl.label.dpi) * pxPerDot) + 'px';
    L.style.height = Math.round(U().mm2dots(tpl.label.hmm, tpl.label.dpi) * pxPerDot) + 'px';
    L.style.background = '#fff';
    tpl.elements.forEach(function (el) {
      var box = document.createElement('div');
      box.style.position = 'absolute';
      box.style.left = Math.round(parseFloat(el.xmm) * pxmm) + 'px';
      box.style.top = Math.round(parseFloat(el.ymm) * pxmm) + 'px';
      var wmm = el.tipe === 'barcode' ? 0 : (el.tipe === 'qr' ? (el.sizemm || 0) : (el.wmm || 0));
      if (wmm) box.style.width = Math.round(wmm * pxmm) + 'px';
      if (el.tipe !== 'barcode' && el.tipe !== 'text' && el.tipe !== 'serial' && el.tipe !== 'tanggal' && el.hmm) {
        box.style.height = Math.round(el.hmm * pxmm) + 'px';
      }
      (function () {
        var isi = G.elemenDom(el, tpl, ctxData, pxmm);
        var muatUlang = function () {
          var ulang = G.elemenDom(el, tpl, ctxData, pxmm);
          box.replaceChild(ulang, isi);
          isi = ulang;
          isi.__muatUlang = muatUlang;
        };
        isi.__muatUlang = muatUlang;
        if (el.tipe === 'gambar' && el.src && !G._imgCache[el.src]) G.pramuatGambar(el.src, muatUlang);
        box.appendChild(isi);
      })();
      L.appendChild(box);
    });
    return L;
  };

  // Muat semua gambar template -> Promise
  G.pramuatSemua = function (tpl) {
    var sedang = tpl.elements.filter(function (el) { return el.tipe === 'gambar' && el.src; });
    if (!sedang.length) return Promise.resolve();
    return Promise.all(sedang.map(function (el) {
      return new Promise(function (res) { G.pramuatGambar(el.src, res); });
    }));
  };

  /*
    keCanvas(tpl, ctxData) -> Promise<canvas> ukuran PERSIS dots label (1 px = 1 dot).
    Dipakai: cetak via driver (PNG), verifikasi.
  */
  G.keCanvas = function (tpl, ctxData) {
    var dpm = U().dpm(tpl.label.dpi);
    return G.pramuatSemua(tpl).then(function () {
      var w = U().mm2dots(tpl.label.wmm, tpl.label.dpi), h = U().mm2dots(tpl.label.hmm, tpl.label.dpi);
      var c = kanvasBaru(w, h), ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      var cd = ctxData || {};
      tpl.elements.forEach(function (el) {
        var x = U().mm2dots(el.xmm, tpl.label.dpi), y = U().mm2dots(el.ymm, tpl.label.dpi);
        try {
          if (el.tipe === 'text' || el.tipe === 'serial' || el.tipe === 'tanggal') {
            var teks = CL.nilai.nilaiElemen(el, cd.baris, cd).teks;
            var wDots = U().mm2dots(el.wmm || tpl.label.wmm, tpl.label.dpi);
            var lines = G.barisTeks(el, teks, wDots);
            var tinggi = Math.max(1, lines.length * U().teksTinggiDots(el.font || '2', +el.ymul || 1));
            var sub = kanvasBaru(wDots, tinggi);
            G.tulisBaris(sub.getContext('2d'), el, lines, wDots);
            ctx.drawImage(sub, x, y);
          } else if (el.tipe === 'barcode') {
            var cb2 = G.barcodeKeCanvas(el, CL.nilai.nilaiElemen(el, cd.baris, cd).teks, tpl.label.dpi);
            ctx.drawImage(cb2, x, y);
          } else if (el.tipe === 'qr') {
            ctx.drawImage(G.qrKeCanvas(el, CL.nilai.nilaiElemen(el, cd.baris, cd).teks), x, y);
          } else if (el.tipe === 'gambar') {
            ctx.drawImage(G.gambarKeCanvas(el, tpl.label.dpi), x, y);
          } else if (el.tipe === 'garis') {
            ctx.fillStyle = '#000';
            ctx.fillRect(x, y, Math.max(1, U().mm2dots(el.wmm, tpl.label.dpi)), Math.max(1, U().mm2dots(el.hmm, tpl.label.dpi)));
          } else if (el.tipe === 'kotak') {
            var ww = Math.max(1, U().mm2dots(el.wmm, tpl.label.dpi)), hh = Math.max(1, U().mm2dots(el.hmm, tpl.label.dpi));
            var tb = Math.max(1, U().mm2dots(el.tebal || 1, tpl.label.dpi));
            if (el.isi) { ctx.fillStyle = '#000'; ctx.fillRect(x, y, ww, hh); }
            else { ctx.strokeStyle = '#000'; ctx.lineWidth = tb; ctx.strokeRect(x + tb / 2, y + tb / 2, ww - tb, hh - tb); }
          }
        } catch (e) { /* lewati elemen bermasalah agar sisanya tetap tampil */ }
      });
      return c;
    });
  };

  // Jumlah modul QR (utk hitung ukuran saat resize). 0 = gagal.
  G.hitungModulQR = function (teks, ecc) {
    try { var q = qrcode(0, ecc || 'M'); q.addData(String(teks)); q.make(); return q.getModuleCount(); }
    catch (e) { return 0; }
  };

  /*
    keCanvasBaris(tpl, daftarCtx, lebarMm) -> Promise<canvas> satu BARIS KERTAS
    (lebar media, tinggi = label) berisi beberapa label berdampingan (kolom).
    daftarCtx = [{baris,no,serial,tanggal}, ...] sepanjang jumlah kolom.
    Dipakai jalur cetak via driver supaya roll multi-kolom tidak boros.
  */
  G.keCanvasBaris = function (tpl, daftarCtx, lebarMm) {
    var dpm = U().dpm(tpl.label.dpi);
    return G.pramuatSemua(tpl).then(function () {
      var L = tpl.label;
      var wmm = Number(lebarMm) || L.mediaWmm || L.wmm;
      var W = U().mm2dots(wmm, L.dpi), H = U().mm2dots(L.hmm, L.dpi);
      var c = kanvasBaru(W, H), ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      var pitch = Number(L.wmm) + (Number(L.gapXmm) || 0);
      daftarCtx.forEach(function (cd, k) {
        var xoff = U().mm2dots((Number(L.x0mm) || 0) + k * pitch, L.dpi);
        var sub = G._labelKeCtx(tpl, cd || {}, xoff);
        ctx.drawImage(sub, 0, 0);
      });
      return c;
    });
  };

  // Render satu label pada canvas transparan full-media, elemen digeser xoff dots.
  G._labelKeCtx = function (tpl, cd, xoff) {
    var L = tpl.label;
    var W = U().mm2dots(L.mediaWmm || L.wmm, L.dpi), H = U().mm2dots(L.hmm, L.dpi);
    var c = kanvasBaru(W, H), ctx = c.getContext('2d');
    tpl.elements.forEach(function (el) {
      var x = U().mm2dots(el.xmm, L.dpi) + (xoff || 0), y = U().mm2dots(el.ymm, L.dpi);
      try {
        if (el.tipe === 'text' || el.tipe === 'serial' || el.tipe === 'tanggal') {
          var teks = CL.nilai.nilaiElemen(el, cd.baris, cd).teks;
          var wDots = U().mm2dots(el.wmm || L.wmm, L.dpi);
          var lines = G.barisTeks(el, teks, wDots);
          var tinggi = Math.max(1, lines.length * U().teksTinggiDots(el.font || '2', +el.ymul || 1));
          var sub = kanvasBaru(wDots, tinggi);
          G.tulisBaris(sub.getContext('2d'), el, lines, wDots);
          ctx.drawImage(sub, x, y);
        } else if (el.tipe === 'barcode') {
          ctx.drawImage(G.barcodeKeCanvas(el, CL.nilai.nilaiElemen(el, cd.baris, cd).teks, L.dpi), x, y);
        } else if (el.tipe === 'qr') {
          ctx.drawImage(G.qrKeCanvas(el, CL.nilai.nilaiElemen(el, cd.baris, cd).teks), x, y);
        } else if (el.tipe === 'gambar') {
          ctx.drawImage(G.gambarKeCanvas(el, L.dpi), x, y);
        } else if (el.tipe === 'garis') {
          ctx.fillStyle = '#000';
          ctx.fillRect(x, y, Math.max(1, U().mm2dots(el.wmm, L.dpi)), Math.max(1, U().mm2dots(el.hmm, L.dpi)));
        } else if (el.tipe === 'kotak') {
          var ww = Math.max(1, U().mm2dots(el.wmm, L.dpi)), hh = Math.max(1, U().mm2dots(el.hmm, L.dpi));
          var tb = Math.max(1, U().mm2dots(el.tebal || 1, L.dpi));
          if (el.isi) { ctx.fillStyle = '#000'; ctx.fillRect(x, y, ww, hh); }
          else { ctx.strokeStyle = '#000'; ctx.lineWidth = tb; ctx.strokeRect(x + tb / 2, y + tb / 2, ww - tb, hh - tb); }
        }
      } catch (e) { /* lewati elemen bermasalah */ }
    });
    return c;
  };

})(typeof window !== 'undefined' ? window : this);
