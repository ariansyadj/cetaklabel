/* cetak.js — orkestrasi batch: baris terpetakan -> job TSPL -> unduh/salin/cetak. Browser-only. */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  var C = CL.cetak = {};

  function S() { return CL.app.S; }
  function $(id) { return document.getElementById(id); }

  // Ambil baris terpilih dari data, hanya kolom yang dipetakan (kunci logis).
  C.barisData = function () {
    var s = S();
    if (!s.data) return [];
    var out = [];
    s.data.rows.forEach(function (r, i) {
      if (!s.pilih[String(i)]) return;
      var o = { __kopi: r.__kopi };
      Object.keys(s.tpl.bindings || {}).forEach(function (k) {
        var kolom = s.tpl.bindings[k];
        if (kolom) o[k] = r[kolom];
      });
      out.push(o);
    });
    return out;
  };

  C.hitungan = function () {
    var s = S();
    var baris = C.barisData();
    var kopiDef = Math.max(1, parseInt($('kopiDefault') && $('kopiDefault').value, 10) || 1);
    var total = 0;
    baris.forEach(function (b) { total += Math.max(1, parseInt(b.__kopi, 10) || kopiDef); });
    var kolom = Math.max(1, parseInt(s.tpl.label.kolom, 10) || 1);
    var mode = $('modeBaris') ? $('modeBaris').value : 'pack';
    var kertas = mode === 'sama' ? baris.length : Math.ceil(total / kolom);
    var panjang = kertas * (parseFloat(s.tpl.label.hmm) + parseFloat(s.tpl.label.gapYmm || 0));
    return { baris: baris.length, label: total, kertas: kertas, panjangMm: panjang, mode: mode };
  };

  function opsiUI() {
    var pakaiTanggal = $('pakaiTanggal') ? $('pakaiTanggal').checked : true;
    return {
      modeBaris: $('modeBaris') ? $('modeBaris').value : 'pack',
      serialMulai: parseInt($('serialMulai') && $('serialMulai').value, 10) || 1,
      serialLangkah: parseInt($('serialLangkah') && $('serialLangkah').value, 10) || 1,
      kopi: parseInt($('kopiDefault') && $('kopiDefault').value, 10) || 1,
      tanggal: pakaiTanggal ? new Date() : new Date(2000, 0, 1)
    };
  }

  // Siapkan _bitmap utk semua elemen gambar (BITMAP hex TSPL).
  C.siapkanGambar = function (tpl) {
    var pekerjaan = tpl.elements.filter(function (el) { return el.tipe === 'gambar' && el.src; }).map(function (el) {
      return new Promise(function (res) {
        CL.gambar.pramuatGambar(el.src, function () {
          var img = CL.gambar._imgCache[el.src];
          if (!img) { res(); return; }
          var w = CL.units.mm2dots(el.wmm, tpl.label.dpi), h = CL.units.mm2dots(el.hmm, tpl.label.dpi);
          CL.bitmap.gambarKeBitmap(img, w, h, { threshold: el.threshold, dither: el.dither, invert: el.invert })
            .then(function (hasil) { el._bitmap = hasil; res(); })
            .catch(function () { res(); });
        });
      });
    });
    return Promise.all(pekerjaan);
  };

  function unduhBerkas(nama, teks) {
    var b = new Blob([teks], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = nama;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  function namaFile(ext) {
    var nama = String(S().tpl.name || 'label').toLowerCase().replace(/[^\w\-]+/g, '-').replace(/-+/g, '-').slice(0, 32);
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return 'cetaklabel_' + nama + '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.' + ext;
  }

  C.unduhPrn = function () {
    var s = S();
    var baris = C.barisData();
    if (!baris.length) { CL.app.toast('Tidak ada baris terpilih — isi data di tab Data', 'err'); return; }
    C.siapkanGambar(s.tpl).then(function () {
      var j = CL.tspl.genJob(s.tpl, baris, opsiUI());
      unduhBerkas(namaFile('prn'), j.teks);
      CL.app.logCetak('⬇ .prn — ' + j.jumlahLabel + ' label · ' + j.jumlahBarisKertas + ' baris kertas · ' + Math.round(j.teks.length / 1024) + ' KB');
      j.peringatan.forEach(function (p) { CL.app.logCetak('⚠ ' + p); });
      CL.app.toast('Terunduh: ' + j.jumlahLabel + ' label', 'ok');
    }).catch(function (e) { CL.app.toast('Gagal menyiapkan: ' + e.message, 'err'); });
  };

  C.salinTspl = function () {
    var s = S();
    var baris = C.barisData();
    C.siapkanGambar(s.tpl).then(function () {
      var j = CL.tspl.genJob(s.tpl, baris.length ? baris : [null], opsiUI());
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(j.teks).then(function () {
          CL.app.toast('TSPL disalin ke clipboard (' + j.jumlahLabel + ' label)', 'ok');
        }).catch(function () { CL.app.modalTspl(j.teks); });
      } else CL.app.modalTspl(j.teks);
    });
  };

  C.unduhTes = function () {
    var s = S();
    var baris = C.barisData();
    var satu = baris.length ? [baris[0]] : [null];
    C.siapkanGambar(s.tpl).then(function () {
      var j = CL.tspl.genJob(s.tpl, satu, opsiUI());
      unduhBerkas(namaFile('prn'), j.teks);
      CL.app.logCetak('⬇ .prn tes — 1 label');
      CL.app.toast('Terunduh tes 1 label', 'ok');
    }).catch(function (e) { CL.app.toast('Gagal: ' + e.message, 'err'); });
  };

  C.cetakDialog = function () {
    var s = S();
    var baris = C.barisData();
    var barisSatu = baris.length ? baris[0] : null;
    CL.gambar.keCanvas(s.tpl, { baris: barisSatu, no: 1, serial: 1, tanggal: new Date() }).then(function (c) {
      var url = c.toDataURL('image/png');
      var L = s.tpl.label;
      var w = window.open('', '_blank');
      if (!w) { CL.app.toast('Popup diblokir browser — izinkan popup', 'err'); return; }
      w.document.write('<html><head><title>Cetak label</title><style>@page{size:' + L.wmm + 'mm ' + L.hmm + 'mm;margin:0}html,body{margin:0;padding:0}img{width:' + L.wmm + 'mm;height:' + L.hmm + 'mm;display:block}</style></head><body><img src="' + url + '" onload="setTimeout(function(){window.focus();window.print();},250)"></body></html>');
      w.document.close();
      CL.app.logCetak('🖨 Dialog cetak 1 label — pastikan skala 100%, margin none');
    });
  };

// ---------- cetak langsung (M2) ----------
  var _stop = false;
  C._abort = null;

  C.dasarBridge = function () {
    var v = null;
    try { v = localStorage.getItem('cetaklabel.bridge.v1'); } catch (e) { }
    if (v) return v.replace(/\/$/, '');
    // Kalau app disajikan langsung oleh jembatan (mode all-in-one), pakai origin
    // yang sama — tidak perlu isi alamat manual.
    try {
      if (location.protocol === 'http:' && /\/\/(127\.0\.0\.1|localhost|\[::1\]|(\d+\.\d+\.\d+\.\d+)):\d+/.test(location.origin)) {
        return location.origin.replace(/\/$/, '');
      }
    } catch (e) { }
    return (CL.transport && CL.transport.bridge.DASAR) || 'http://127.0.0.1:8790';
  };
  C.jalurAktif = function () { var s = $('jalurCetak'); return s ? s.value : 'unduh'; };
  C._defaultPrinter = null;
  var KUNCI_JALUR = 'cetaklabel.jalur.v1';

  // Pilihan jalur + printer + TCP disimpan — reload tidak boleh diam-diam
  // balik ke 'unduh' / printer kosong (klik tes jadi unduh, bukan cetak).
  C.simpanJalur = function () {
    try {
      localStorage.setItem(KUNCI_JALUR, JSON.stringify({
        jalur: C.jalurAktif(),
        printer: $('printerNama') ? $('printerNama').value : '',
        host: $('tcpHost') ? $('tcpHost').value : '',
        port: $('tcpPort') ? $('tcpPort').value : ''
      }));
    } catch (e) { }
  };
  C.pulihkanJalur = function () {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(KUNCI_JALUR) || 'null'); } catch (e) { o = null; }
    if (!o) return;
    try {
      if (o.jalur && $('jalurCetak')) $('jalurCetak').value = o.jalur;
      if (o.printer !== undefined && $('printerNama')) $('printerNama').value = o.printer || '';
      if (o.host !== undefined && $('tcpHost')) $('tcpHost').value = o.host || '';
      if (o.port !== undefined && $('tcpPort')) $('tcpPort').value = o.port || '9100';
    } catch (e) { }
  };
  C.stopDiminta = function () { return _stop; };
  C.hentikan = function () {
    _stop = true;
    if (C._abort) { try { C._abort.abort(); } catch (e) { } }
    CL.app.toast('Dihentikan');
  };

  C.progres = function (persen, ket) {
    var bar = $('progresCetak'), isi = $('progresIsi'), pet = $('bridgePetunjuk'), stop = $('btStopCetak');
    if (bar) bar.style.display = 'block';
    if (isi) isi.style.width = Math.max(0, Math.min(100, persen)) + '%';
    if (pet && ket) { pet.textContent = ket; pet.style.color = ''; }
    if (stop) stop.style.display = '';
  };
  C.selesaiProgres = function (ket, ok) {
    var stop = $('btStopCetak'), pet = $('bridgePetunjuk');
    if (stop) stop.style.display = 'none';
    if (pet && ket) { pet.textContent = ket; pet.style.color = ok ? 'var(--hijau)' : 'var(--merah)'; }
  };

  C.cekBridge = function () {
    var dasar = C.dasarBridge();
    var info = $('bridgeInfo');
    if (info) info.textContent = 'memeriksa ' + dasar + ' …';
    return CL.transport.bridge.status(dasar, 1500)
      .then(function (st) {
        var daftar = (st.printers || []);
        var dl = $('daftarPrinter');
        if (dl) {
          dl.innerHTML = '';
          daftar.forEach(function (p) {
            var o = document.createElement('option');
            o.value = p.nama;
            if (p.default) o.label = '(default)';
            dl.appendChild(o);
          });
        }
        var inp = $('printerNama');
        if (inp && !inp.value && st.default) inp.value = st.default;
        C._defaultPrinter = st.default || null;
        C.simpanJalur();
        var ket = '🟢 v' + st.versi + ' · ' + st.os + ' · ' + daftar.length + ' printer' + (st.bisa_spool ? '' : ' · spooler TIDAK aktif');
        if (info) info.textContent = ket;
        CL.app.logCetak('🔌 jembatan ' + dasar + ' → ' + ket);
        CL.app.toast('Jembatan aktif · ' + daftar.length + ' printer', 'ok');
        return st;
      })
      .catch(function (e) {
        if (info) info.textContent = '🔴 tidak ada jembatan di ' + dasar;
        CL.app.logCetak('🔴 jembatan tidak aktif: ' + (e && e.message ? e.message : e));
        return null;
      });
  };

  C.kirim = function (teks) {
    var jalur = C.jalurAktif();
    var host = $('tcpHost') ? $('tcpHost').value.trim() : '';
    var port = $('tcpPort') ? (parseInt($('tcpPort').value, 10) || 9100) : 9100;
    var printer = $('printerNama') ? $('printerNama').value.trim() : '';
    if (!printer && C._defaultPrinter) printer = C._defaultPrinter;
    if (jalur === 'bridge-spool' || jalur === 'bridge-tcp' || jalur === 'gambar') {
      if ((jalur === 'bridge-spool' || jalur === 'gambar') && !printer) return Promise.reject(new Error('nama printer kosong — tekan 🔌 Cek jembatan dulu'));
      var mode = jalur === 'bridge-spool' ? 'spool' : (jalur === 'gambar' ? 'gambar' : 'tcp');
      var paket = {
        mode: mode, printer: printer, host: host, port: port,
        // mode gambar: `teks` SUDAH base64 (dari canvas.toDataURL) — jangan di-b64 lagi
        // (b64() meng-encode UTF-8 -> merusak PNG: "cannot identify image file").
        data_b64: (jalur === 'gambar') ? teks : CL.transport.bridge.b64(teks)
      };
      if (jalur === 'gambar') {
        var L = S().tpl.label;
        paket.w_mm = Number(L.wmm);
        paket.h_mm = Number(L.hmm);
      }
      C._abort = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      return CL.transport.bridge.cetak(C.dasarBridge(), paket, { signal: C._abort ? C._abort.signal : undefined });
    }
    if (jalur === 'usb') {
      if (!CL.transport.usb.supported()) return Promise.reject(new Error('WebUSB tidak tersedia di browser ini'));
      return CL.transport.usb.kirim(CL.transport.bridge.teksKeUint8(teks), function (p, k) { C.progres(70 + p * 0.3, k); });
    }
    if (jalur === 'dialog') { C.cetakDialog(); return Promise.resolve({ backend: 'dialog' }); }
    unduhBerkas(namaFile('prn'), teks);
    return Promise.resolve({ backend: 'unduh' });
  };

  // Kirim PNG (base64) ke jembatan lewat driver GDI, ukuran fisik lebarMm x tinggi label.
  C.kirimGambar = function (b64png, lebarMm) {
    var printer = $('printerNama') ? $('printerNama').value.trim() : '';
    if (!printer && C._defaultPrinter) printer = C._defaultPrinter;
    if (!printer) return Promise.reject(new Error('nama printer kosong — tekan 🔌 Cek jembatan dulu'));
    var L = S().tpl.label;
    C._abort = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    return CL.transport.bridge.cetak(C.dasarBridge(), {
      mode: 'gambar', printer: printer,
      w_mm: Number(lebarMm), h_mm: Number(L.hmm),
      data_b64: b64png
    }, { signal: C._abort ? C._abort.signal : undefined });
  };

  C.cetakLive = function (semua) {
    var s = S();
    var baris = C.barisData();
    if (semua && !baris.length) { CL.app.toast('Tidak ada baris terpilih', 'err'); return; }
    _stop = false;
    var input = semua ? baris : (baris.length ? [baris[0]] : [null]);
    C.progres(15, (semua ? 'Menyiapkan ' + baris.length + ' baris…' : 'Menyiapkan 1 label…') + ' · jalur=' + C.jalurAktif());
    C.siapkanGambar(s.tpl).then(function () {
      // Jalur gambar: tiap stiker dirender ke PNG lalu dicetak lewat driver —
      // layout ikut render kanvas (sama dgn pratinjau/dialog), bukan TSPL/ZPL.
      if (C.jalurAktif() === 'gambar') return C._cetakGambarBatch(s.tpl, input);
      var j = CL.tspl.genJob(s.tpl, input, opsiUI());
      C.progres(55, j.jumlahLabel + ' label · ' + (j.teks.length / 1024).toFixed(1) + ' KB — mengirim…');
      return C.kirim(j.teks).then(function (info) {
        var b = (info && info.backend) ? info.backend : C.jalurAktif();
        CL.app.logCetak('🖨 ' + (semua ? 'batch ' + j.jumlahLabel : 'tes 1') + ' label via ' + b);
        CL.app.toast('Terkirim via ' + b, 'ok');
        C.selesaiProgres('Terkirim ✅ ' + new Date().toLocaleTimeString('id-ID') + ' (' + b + ')', true);
      });
    }).catch(function (e) {
      var pesan = (e && e.name === 'AbortError') ? 'dibatalkan' : (e && e.message ? e.message : String(e));
      CL.app.logCetak('❌ cetak gagal: ' + pesan);
      CL.app.toast('Gagal: ' + pesan, 'err');
      C.selesaiProgres('Gagal: ' + pesan, false);
    });
  };

  // Render per BARIS KERTAS (kolom berdampingan) lalu kirim PNG berurutan.
  // Roll 3-line: 3 data per baris kertas (mode pack), bukan 1 per baris.
  C._cetakGambarBatch = function (tpl, barisList) {
    var o = opsiUI();
    var kolom = Math.max(1, parseInt(tpl.label.kolom, 10) || 1);
    var stiker = CL.tspl.daftarStiker(barisList, o);
    var sn = o.serialMulai || 1;
    function ctxDari(st) {
      var c = { baris: st.baris, no: st.no, serial: sn, tanggal: o.tanggal };
      sn += o.serialLangkah || 1;
      return c;
    }
    // Susun baris kertas: pack = potong per `kolom`; sama = tiap stiker 1 baris
    // (label sama diisi ke semua kolom).
    var barisKertas = [];
    if (o.modeBaris === 'sama') {
      stiker.forEach(function (st) {
        var satu = ctxDari(st);
        var isi = [];
        for (var k = 0; k < kolom; k++) isi.push(satu);
        barisKertas.push(isi);
      });
    } else {
      for (var i = 0; i < stiker.length; i += kolom) {
        var grup = stiker.slice(i, i + kolom).map(ctxDari);
        barisKertas.push(grup);
      }
    }
    var total = barisKertas.length;
    if (!total) { barisKertas = [[{ baris: null, no: 1, serial: 1, tanggal: o.tanggal }]]; total = 1; }
    var mediaW = Number(tpl.label.mediaWmm) || (kolom * tpl.label.wmm + (kolom - 1) * (tpl.label.gapXmm || 0));
    var idx = 0;
    function kirimSatu() {
      if (C.stopDiminta()) return Promise.reject(new Error('dibatalkan user'));
      if (idx >= barisKertas.length) return Promise.resolve({ backend: 'driver-gdi' });
      var grup = barisKertas[idx];
      return CL.gambar.keCanvasBaris(tpl, grup, mediaW).then(function (c) {
        var b64 = c.toDataURL('image/png').split(',')[1];
        idx++;
        C.progres(15 + (idx / total) * 80, 'Baris kertas ' + idx + '/' + total + ' — kirim…');
        return C.kirimGambar(b64, mediaW);
      }).then(function () { return kirimSatu(); });
    }
    return kirimSatu().then(function () {
      var jmlLabel = 0; barisKertas.forEach(function (g) { jmlLabel += g.length; });
      CL.app.logCetak('🖨 ' + jmlLabel + ' label · ' + barisKertas.length + ' baris kertas via driver (GDI)');
      CL.app.toast('Terkirim via driver · ' + jmlLabel + ' label', 'ok');
      C.selesaiProgres('Terkirim ✅ ' + new Date().toLocaleTimeString('id-ID') + ' (driver)', true);
    });
  };

})(typeof window !== 'undefined' ? window : this);
