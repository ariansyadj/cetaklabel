/* properti.js — panel properti elemen terpilih. Browser-only. */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  var P = CL.properti = {};
  var H = {};

  function $(id) { return document.getElementById(id); }
  P.init = function (hooks) { H = hooks || {}; };

  function S() { return CL.app && CL.app.S; }
  function el() { return CL.kanvas.ambil(); }

  function mulai() { H.mulaiUbah && H.mulaiUbah(); }
  function selesai() { H.selesaiUbah && H.selesaiUbah(); }

  function baris(labelTeks, node) {
    var d = document.createElement('div');
    d.className = 'prow';
    var l = document.createElement('label');
    l.textContent = labelTeks;
    d.appendChild(l); d.appendChild(node);
    return d;
  }

  var _sudahUbah = false;
  // input generik: update model di 'change', undo sekali per fokus
  function ikat(input, terapkan, opsi) {
    opsi = opsi || {};
    input.addEventListener('focus', function () { _sudahUbah = false; });
    input.addEventListener(opsi.live ? 'input' : 'change', function () {
      if (!_sudahUbah) { mulai(); _sudahUbah = true; }
      try { terapkan(input.value, input); } catch (e) { CL.app.toast(e.message, 'err'); }
      if (opsi.live) { opsi.liveUbah ? opsi.liveUbah() : CL.kanvas.renderUlangIsi(); selesai(); }
      else { selesai(); P.render(); CL.kanvas.render(); }
    });
  }

  function inputTeks(val, cb, opsi) {
    var i = document.createElement('input');
    i.type = 'text'; i.value = val == null ? '' : val;
    ikat(i, cb, opsi);
    return i;
  }
  function inputNum(val, step, cb, opsi) {
    var i = document.createElement('input');
    i.type = 'number'; i.step = step || 0.1; i.value = val;
    ikat(i, function (v) { cb(parseFloat(v)); }, opsi);
    return i;
  }
  function select(dari, val, cb) {
    var s = document.createElement('select');
    dari.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o[0]; op.textContent = o[1];
      if (String(o[0]) === String(val)) op.selected = true;
      s.appendChild(op);
    });
    ikat(s, cb);
    return s;
  }
  function cek(val, labelTeks, cb) {
    var w = document.createElement('label');
    w.className = 'kecil';
    var i = document.createElement('input');
    i.type = 'checkbox'; i.checked = !!val;
    ikat(i, function (v) { cb(i.checked); });
    w.appendChild(i); w.appendChild(document.createTextNode(' ' + labelTeks));
    return w;
  }

  function judul(tteks) {
    var d = document.createElement('div');
    d.className = 'kecil muted';
    d.style.margin = '8px 0 2px';
    d.textContent = tteks;
    return d;
  }

  function bikinBind() {
    var tpl = S().tpl;
    var opsi = [['', '— tidak —'], ['#serial', '#serial (nomor seri)'], ['#baris', '#baris (no. baris)']];
    Object.keys(tpl.bindings || {}).forEach(function (k) {
      opsi.push([k, k + ' → ' + (tpl.bindings[k] || '…')]);
    });
    opsi.push(['__baru__', '＋ kunci baru…']);
    return opsi;
  }

  var SIM_LABEL = { '128': 'CODE128', '39': 'CODE39-2', '93': 'CODE93', 'EAN13': 'EAN13', 'EAN8': 'EAN8', 'UPCA': 'UPC-A', 'UPCE': 'UPC-E', 'ITF': 'ITF', 'CODABAR': 'CODABAR' };

  // ---------- render panel ----------
  P.render = function () {
    var body = $('propBody'), isu = $('propIsu');
    if (!body || !S()) return;
    var e = el();
    body.innerHTML = ''; isu.innerHTML = '';
    if (!e) { body.innerHTML = '<p class="muted">Pilih elemen di kanvas…</p>'; return; }
    var tpl = S().tpl;

    // aksi cepat
    var aksi = document.createElement('div');
    aksi.className = 'barisaksi';
    var bDup = document.createElement('button'); bDup.className = 'kecilbtn'; bDup.textContent = '⧉ Duplikat';
    bDup.addEventListener('click', function () { CL.kanvas.duplikatTerpilih(); P.render(); });
    var bDel = document.createElement('button'); bDel.className = 'kecilbtn danger'; bDel.textContent = '🗑 Hapus';
    bDel.addEventListener('click', function () { CL.kanvas.hapusTerpilih(); P.render(); });
    aksi.appendChild(bDup); aksi.appendChild(bDel);
    body.appendChild(aksi);

    // posisi
    body.appendChild(judul('Posisi (mm)'));
    body.appendChild(baris('X', inputNum(e.xmm, 0.1, function (v) { e.xmm = isNaN(v) ? 0 : v; }, { live: false })));
    body.appendChild(baris('Y', inputNum(e.ymm, 0.1, function (v) { e.ymm = isNaN(v) ? 0 : v; })));

    // rotasi
    if (['text', 'barcode', 'qr', 'serial', 'tanggal'].indexOf(e.tipe) !== -1) {
      body.appendChild(baris('Rotasi', select([[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']], e.rot || 0, function (v) { e.rot = parseInt(v, 10) || 0; })));
    }

    if (e.tipe === 'text' || e.tipe === 'serial' || e.tipe === 'tanggal') {
      body.appendChild(judul('Teks'));
      if (e.tipe === 'text') {
        var ta = document.createElement('textarea');
        ta.rows = 2; ta.value = e.konten || '';
        ta.addEventListener('focus', function () { _sudahUbah = false; });
        ta.addEventListener('input', function () {
          if (!_sudahUbah) { mulai(); _sudahUbah = true; }
          e.konten = ta.value;
          CL.kanvas.renderUlangIsi();
        });
        body.appendChild(baris('Konten', ta));
      }
      if (e.tipe === 'serial') body.appendChild(baris('Format', inputTeks(e.format, function (v) { e.format = v; }, { live: true })));
      if (e.tipe === 'tanggal') body.appendChild(baris('Format', inputTeks(e.format, function (v) { e.format = v; }, { live: true })));
      body.appendChild(baris('Bind data', select(bikinBind(), e.bind || '', function (v) {
        if (v === '__baru__') { kunciBaru(); P.render(); return; }
        e.bind = v;
      })));
      body.appendChild(baris('Prefix', inputTeks(e.prefix, function (v) { e.prefix = v; }, { live: true })));
      body.appendChild(baris('Suffix', inputTeks(e.suffix, function (v) { e.suffix = v; }, { live: true })));
      body.appendChild(baris('Font', select([['0', '0 (8×12)'], ['1', '1 (12×20)'], ['2', '2 (16×24)'], ['3', '3 (24×32)'], ['4', '4 (32×48)']], e.font || '2', function (v) { e.font = v; })));
      body.appendChild(baris('Skala X', inputNum(e.xmul || 1, 1, function (v) { e.xmul = Math.max(1, parseInt(v, 10) || 1); })));
      body.appendChild(baris('Skala Y', inputNum(e.ymul || 1, 1, function (v) { e.ymul = Math.max(1, parseInt(v, 10) || 1); })));
      body.appendChild(baris('Lebar (mm)', inputNum(e.wmm, 0.5, function (v) { e.wmm = Math.max(1, v); })));
      var bcFit = document.createElement('button');
      bcFit.className = 'kecilbtn'; bcFit.textContent = '⤢ Lebar = kolom label';
      bcFit.title = 'Set lebar elemen agar pas selebar kolom label (untuk rata tengah/kanan penuh)';
      bcFit.addEventListener('click', function () {
        mulai();
        e.wmm = Number(S().tpl.label.wmm) || e.wmm;
        selesai();
        P.render();
        CL.app.toast('Lebar diset ' + e.wmm + ' mm (selebar kolom)', 'ok');
      });
      body.appendChild(baris('', bcFit));
      body.appendChild(baris('Rata', select([['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']], e.align || 'left', function (v) {
        e.align = v;
        // Rata tengah/kanan hanya berefek kalau teks muat di kotak — lebarkan otomatis.
        if (v !== 'left' && ['text', 'serial', 'tanggal'].indexOf(e.tipe) !== -1) {
          var perlu = CL.kanvas.lebarTeksButuhMm(e);
          if (perlu > (e.wmm || 0) + 0.01) {
            e.wmm = perlu;
            CL.app.toast('Kotak dilebarkan ke ' + perlu + ' mm agar teks muat & bisa dirata', 'ok');
          }
        }
      })));
      body.appendChild(cek(e.wrap, 'Word-wrap dalam lebar', function (v) { e.wrap = v; }));
    }

    if (e.tipe === 'barcode') {
      body.appendChild(judul('Barcode'));
      body.appendChild(baris('Tipe', select(Object.keys(SIM_LABEL).map(function (k) { return [k, SIM_LABEL[k]]; }), e.sim, function (v) { e.sim = v; })));
      body.appendChild(baris('Konten', inputTeks(e.konten, function (v) { e.konten = v; }, { live: true })));
      body.appendChild(baris('Bind data', select(bikinBind(), e.bind || '', function (v) { if (v === '__baru__') { kunciBaru(); } else { e.bind = v; } })));
      body.appendChild(baris('Tinggi (mm)', inputNum(e.hmm, 0.5, function (v) { e.hmm = Math.max(1, v); })));
      body.appendChild(baris('Narrow', inputNum(e.narrow, 1, function (v) { e.narrow = Math.min(10, Math.max(1, parseInt(v, 10) || 1)); })));
      body.appendChild(baris('Wide', inputNum(e.wide, 1, function (v) { e.wide = Math.min(10, Math.max(1, parseInt(v, 10) || 2)); })));
      body.appendChild(cek(e.hri, 'Tampilkan angka (HRI)', function (v) { e.hri = v; }));
    }

    if (e.tipe === 'qr') {
      body.appendChild(judul('QR Code'));
      body.appendChild(baris('Konten', inputTeks(e.konten, function (v) { e.konten = v; }, { live: true })));
      body.appendChild(baris('Bind data', select(bikinBind(), e.bind || '', function (v) { if (v === '__baru__') { kunciBaru(); } else { e.bind = v; } })));
      body.appendChild(baris('ECC', select([['L', 'L'], ['M', 'M'], ['Q', 'Q'], ['H', 'H']], e.ecc || 'M', function (v) { e.ecc = v; })));
      body.appendChild(baris('Cell (dot)', inputNum(e.cell, 1, function (v) { e.cell = Math.min(10, Math.max(1, parseInt(v, 10) || 2)); })));
      body.appendChild(baris('Ukuran (mm)', inputNum(e.sizemm, 0.5, function (v) {
        e.sizemm = Math.max(2, v);
        var teks = CL.nilai.nilaiElemen(e, S().ctxData ? S().ctxData().baris : null, S().ctxData ? S().ctxData() : {}).teks;
        var modul = CL.gambar.hitungModulQR(teks, e.ecc);
        if (modul > 0) e.cell = CL.units.clamp(Math.round((e.sizemm * CL.units.dpm(tpl.label.dpi)) / modul), 1, 10);
      })));
    }

    if (e.tipe === 'gambar') {
      body.appendChild(judul('Gambar'));
      var fi = document.createElement('input');
      fi.type = 'file'; fi.accept = 'image/*';
      fi.addEventListener('change', function () {
        var f = fi.files && fi.files[0];
        if (!f) return;
        if (f.size > 2 * 1024 * 1024) { CL.app.toast('Gambar > 2 MB — perkecil dulu', 'err'); return; }
        var rd = new FileReader();
        rd.onload = function () {
          mulai();
          e.src = rd.result;
          CL.gambar.pramuatGambar(e.src, function () { P.render(); CL.kanvas.render(); });
          selesai();
        };
        rd.readAsDataURL(f);
      });
      body.appendChild(baris('File', fi));
      var bHapus = document.createElement('button');
      bHapus.className = 'kecilbtn'; bHapus.textContent = 'Kosongkan gambar';
      bHapus.addEventListener('click', function () { mulai(); e.src = ''; selesai(); CL.kanvas.render(); P.render(); });
      body.appendChild(bHapus);
      body.appendChild(baris('Lebar (mm)', inputNum(e.wmm, 0.5, function (v) { e.wmm = Math.max(0.5, v); })));
      body.appendChild(baris('Tinggi (mm)', inputNum(e.hmm, 0.5, function (v) { e.hmm = Math.max(0.5, v); })));
      var rth = document.createElement('input');
      rth.type = 'range'; rth.min = 0; rth.max = 255; rth.value = e.threshold || 128;
      rth.addEventListener('input', function () { e.threshold = parseInt(rth.value, 10); });
      rth.addEventListener('change', function () { mulai(); selesai(); CL.kanvas.render(); });
      body.appendChild(baris('Ambang', rth));
      body.appendChild(cek(e.dither, 'Dither (untuk foto)', function (v) { e.dither = v; }));
      body.appendChild(cek(e.invert, 'Invert (terbalik?)', function (v) { e.invert = v; }));
    }

    if (e.tipe === 'garis') {
      body.appendChild(judul('Garis'));
      body.appendChild(baris('Panjang (mm)', inputNum(e.wmm, 0.5, function (v) { e.wmm = Math.max(0.5, v); })));
      body.appendChild(baris('Tebal (mm)', inputNum(e.hmm, 0.1, function (v) { e.hmm = Math.max(0.2, v); })));
    }

    if (e.tipe === 'kotak') {
      body.appendChild(judul('Kotak'));
      body.appendChild(baris('Lebar (mm)', inputNum(e.wmm, 0.5, function (v) { e.wmm = Math.max(0.5, v); })));
      body.appendChild(baris('Tinggi (mm)', inputNum(e.hmm, 0.5, function (v) { e.hmm = Math.max(0.5, v); })));
      body.appendChild(baris('Tebal (dot)', inputNum(e.tebal, 1, function (v) { e.tebal = Math.max(1, parseInt(v, 10) || 1); })));
      body.appendChild(cek(e.isi, 'Isi penuh (hitam)', function (v) { e.isi = v; }));
    }

    if (['text', 'barcode', 'qr', 'serial', 'tanggal'].indexOf(e.tipe) !== -1) {
      var cd = (CL.app.S && CL.app.S.ctxData) ? CL.app.S.ctxData() : {};
      var n = CL.nilai.nilaiElemen(e, cd.baris, cd);
      var peta = (S().tpl.bindings || {});
      var sumber = e.bind === '#serial' ? 'nomor seri'
        : e.bind === '#baris' ? 'nomor baris'
        : e.bind ? ('kolom "' + (peta[e.bind] || e.bind) + '"')
        : 'teks desain (belum di-bind)';
      var blok = document.createElement('div');
      blok.className = 'kotakinfo kecil';
      blok.innerHTML = '<b>Isi saat ini:</b> ' + (n.teks === '' ? '<i>(kosong)</i>' : escHtml(n.teks).slice(0, 60)) +
        '<br><span class="muted">sumber: ' + escHtml(sumber) + (cd.baris ? ' · baris #' + (cd.no || 1) : ' · tanpa data') + '</span>';
      body.appendChild(blok);
      if ((e.tipe === 'barcode' || e.tipe === 'qr') && !e.bind) {
        var w = document.createElement('div');
        w.className = 'isu warning';
        w.innerHTML = '⚠️ Belum di-bind ke kolom data — isi tetap teks desain, tidak ikut berubah saat ganti baris. Set <b>Bind data</b> (mis. <code>sku</code>).';
        body.appendChild(w);
      }
    }

    tampilIsu();
  };

  function kunciBaru() {
    var nama = prompt('Nama kunci data baru (huruf kecil, tanpa spasi):', 'harga');
    if (!nama) return;
    nama = String(nama).trim().toLowerCase().replace(/\s+/g, '_');
    if (!nama) return;
    S().tpl.bindings = S().tpl.bindings || {};
    if (!S().tpl.bindings[nama]) S().tpl.bindings[nama] = '';
    CL.app.simpanSegera();
    CL.app.renderData();
    P.render();
  }

  // ---------- validasi ----------
  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function tampilIsu() {
    var isu = $('propIsu');
    var e = el();
    if (!isu || !e) return;
    isu.innerHTML = '';
    var pesan = [];
    if (e.tipe === 'barcode' || e.tipe === 'qr' || e.tipe === 'text') {
      var teks = CL.nilai.nilaiElemen(e, null, { no: 1, serial: 1 }).teks;
      CL.model.cekKonten(e, teks).forEach(function (x) { pesan.push(x); });
    }
    if (e.tipe === 'text' || e.tipe === 'serial' || e.tipe === 'tanggal') {
      if (!e.wrap) {
        var perlu = CL.kanvas.lebarTeksButuhMm(e);
        if (perlu > (e.wmm || 0) + 0.01) {
          pesan.push({ level: 'warning', pesan: 'Teks perlu ' + perlu + ' mm tapi kotak hanya ' + e.wmm + ' mm — rata tengah/kanan tidak berefek. Perkecil Skala X, aktifkan word-wrap, atau lebarkan kotak.' });
        }
      }
      var tinggiB = CL.units.teksTinggiDots(e.font || '2', +e.ymul || 1);
      if (tinggiB > CL.units.mm2dots(e.hmm || 0, S().tpl.label.dpi)) {
        pesan.push({ level: 'warning', pesan: 'Tinggi teks melebihi kotak (perlu ' + Math.ceil((tinggiB / CL.units.dpm(S().tpl.label.dpi)) * 10) / 10 + ' mm)' });
      }
    }
    CL.model.cekTpl(S().tpl).forEach(function (x) {
      if (x.elId === e.id || (!x.elId && e.tipe === 'barcode')) pesan.push(x);
    });
    pesan.slice(0, 6).forEach(function (x) {
      var d = document.createElement('div');
      d.className = 'isu ' + (x.level === 'error' ? 'error' : x.level === 'warning' ? 'warning' : 'info');
      d.textContent = '• ' + x.pesan;
      if (x.teksFix) {
        var b = document.createElement('button');
        b.className = 'kecilbtn'; b.style.marginLeft = '6px'; b.textContent = 'Perbaiki → ' + x.teksFix;
        b.addEventListener('click', function () {
          mulai();
          if (e.bind) { e.konten = x.teksFix; e.bind = ''; } else { e.konten = x.teksFix; }
          selesai(); P.render(); CL.kanvas.render();
        });
        d.appendChild(b);
      }
      isu.appendChild(d);
    });
    if (!pesan.length) {
      var okd = document.createElement('div');
      okd.className = 'isu ok'; okd.textContent = '• Tidak ada masalah terdeteksi';
      isu.appendChild(okd);
    }
  }

})(typeof window !== 'undefined' ? window : this);
