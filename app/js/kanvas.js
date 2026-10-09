/* kanvas.js — desainer: render elemen, drag/resize, pilih, z-order. Browser-only. */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  var K = CL.kanvas = {};

  var S = null, H = {};   // S = state dari app.js; H = hooks
  var drag = null;
  var TIPE_BISA_RESIZE = { text: 1, serial: 1, tanggal: 1, gambar: 1, garis: 1, kotak: 1, qr: 1 };
  var NAMA_TIPE = { text: 'Teks', barcode: 'Barcode', qr: 'QR', gambar: 'Gambar', garis: 'Garis', kotak: 'Kotak', serial: 'Serial', tanggal: 'Tanggal' };

  function $(id) { return document.getElementById(id); }

  K.init = function (state, hooks) {
    S = state; H = hooks || {};
    pasangEvent();
  };

  function pxmm() { return S.pxmm; }
  function panggil(nama) { if (typeof H[nama] === 'function') H[nama](Array.prototype.slice.call(arguments, 1)); }

  function snap(v) {
    if (!S.snap) return Math.round(v * 100) / 100;
    return Math.round(v * 2) / 2; // 0.5 mm
  }

  // ---------- ukuran efektif elemen (mm) ----------
  K.lebarEfektifMm = function (el) {
    var dariModel = el.tipe === 'qr' ? (el.sizemm || 6) : (el.wmm || 10);
    var box = document.querySelector('#label .el[data-id="' + el.id + '"]');
    if (box) {
      var cv = box.querySelector('.isi canvas');
      if (cv && cv.offsetWidth) return cv.offsetWidth / pxmm();
      if (!cv && box.offsetWidth) return box.offsetWidth / pxmm();
    }
    return dariModel;
  };
  K.tinggiEfektifMm = function (el) {
    var dariModel = el.hmm || 3;
    var box = document.querySelector('#label .el[data-id="' + el.id + '"]');
    if (box) {
      var cv = box.querySelector('.isi canvas');
      if (cv && cv.offsetHeight) return cv.offsetHeight / pxmm();
      if (!cv && box.offsetHeight) return box.offsetHeight / pxmm();
    }
    return dariModel;
  };

  // Lebar (mm) yang dibutuhkan agar teks muat tanpa wrap — untuk auto-lebar & peringatan.
  K.lebarTeksButuhMm = function (e, teks) {
    var dpm = CL.units.dpm(S.tpl.label.dpi);
    var isi = (teks === undefined) ? (e.konten || '') : teks;
    var lines = CL.gambar.barisTeks(e, isi, 0);
    var lebar = 0;
    lines.forEach(function (l) { lebar = Math.max(lebar, CL.units.teksLebarDots(l, e.font || '2', +e.xmul || 1)); });
    return Math.ceil((lebar / dpm) * 2) / 2; // bulat 0,5 mm
  };

  // ---------- alat: atur posisi ke label ----------
  // Dipakai untuk elemen terpilih; kalau tidak ada pilihan → semua elemen (kecuali terkunci).
  K.aturPosisi = function (mode, nama) {
    if (!S || !S.tpl) return;
    var terpilih = K.ambil();
    var daftar = terpilih ? [terpilih] : S.tpl.elements.filter(function (e) { return !e.kunci; });
    if (!daftar.length) { CL.app.toast('Pilih elemen lebih dulu', 'err'); return; }
    panggil('mulaiUbah');
    var L = S.tpl.label;
    daftar.forEach(function (el) {
      var w = K.lebarEfektifMm(el), h = K.tinggiEfektifMm(el);
      var x = el.xmm, y = el.ymm;
      if (mode === 'kiri') x = 0;
      else if (mode === 'tengah') x = Math.max(0, (L.wmm - w) / 2);
      else if (mode === 'kanan') x = Math.max(0, L.wmm - w);
      else if (mode === 'atas') y = 0;
      else if (mode === 'tengahV') y = Math.max(0, (L.hmm - h) / 2);
      else if (mode === 'bawah') y = Math.max(0, L.hmm - h);
      el.xmm = Math.round(x * 10) / 10;
      el.ymm = Math.round(y * 10) / 10;
    });
    K.render();
    panggil('selesaiUbah');
    CL.app.toast((terpilih ? 'Elemen dipindah: ' : daftar.length + ' elemen dirata: ') + nama, 'ok');
  };

  // ---------- kunci / buka kunci elemen ----------
  K.toggleKunci = function () {
    var el = K.ambil();
    if (!el) { CL.app.toast('Pilih elemen lebih dulu', 'err'); return; }
    panggil('mulaiUbah');
    el.kunci = !el.kunci;
    K.render();
    CL.properti.render();
    panggil('selesaiUbah');
    CL.app.toast(el.kunci ? '🔒 Elemen dikunci (tidak bisa digeser)' : '🔓 Kunci dibuka');
  };

  // ---------- render penuh ----------
  K.render = function () {
    var L = $('label');
    if (!L || !S || !S.tpl) return;
    var tpl = S.tpl, z = pxmm();
    L.style.width = (tpl.label.wmm * z) + 'px';
    L.style.height = (tpl.label.hmm * z) + 'px';
    L.className = S.grid ? 'grid' : '';
    if (S.grid) {
      var s = z + 'px ' + z + 'px, ' + z + 'px ' + z + 'px, ' + (5 * z) + 'px ' + (5 * z) + 'px, ' + (5 * z) + 'px ' + (5 * z) + 'px';
      L.style.backgroundSize = s;
    }
    L.innerHTML = '';
    tpl.elements.forEach(function (el) {
      L.appendChild(bikinBox(el));
    });
    K.renderDaftar();
    K.status();
    $('infoLabel').innerHTML = '<b>Label:</b> ' + tpl.label.wmm + '×' + tpl.label.hmm + ' mm · ' + tpl.label.dpi + ' dpi<br>' +
      (parseInt(tpl.label.kolom, 10) > 1 ? '<b>Roll:</b> ' + tpl.label.kolom + ' kolom · gap X ' + tpl.label.gapXmm + ' mm · media ' + tpl.label.mediaWmm + ' mm' : '<b>Roll:</b> 1 kolom');
    var d = CL.tspl.dimensi(tpl);
    $('infoMedia').innerHTML = '1 label = <b>' + d.wDots + '×' + d.hDots + '</b> dots';
  };

  function bikinBox(el) {
    var z = pxmm(), tpl = S.tpl;
    var box = document.createElement('div');
    box.className = 'el' + (el.id === S.pilihId ? ' aktif' : '') + (el.kunci ? ' kunci' : '');
    box.dataset.id = el.id;
    box.style.left = (el.xmm * z) + 'px';
    box.style.top = (el.ymm * z) + 'px';
    var lebarMm = lebarElemenMm(el);
    if (lebarMm !== null) box.style.width = (lebarMm * z) + 'px';
    var tinggiMm = tinggiElemenMm(el);
    if (tinggiMm !== null) box.style.height = (tinggiMm * z) + 'px';
    // isi
    var isi = CL.gambar.elemenDom(el, tpl, S.ctxData ? S.ctxData() : {}, z);
    if (el.tipe === 'gambar' && el.src && !CL.gambar._imgCache[el.src]) {
      CL.gambar.pramuatGambar(el.src, function () {
        var baru = CL.gambar.elemenDom(el, tpl, S.ctxData ? S.ctxData() : {}, z);
        box.replaceChild(baru, isi);
      });
    }
    box.appendChild(isi);
    ukurBox(el, box);
    // badge masalah (diisi dari properti/cek)
    var badge = document.createElement('div');
    badge.className = 'badge';
    box.appendChild(badge);
    // PERINGATAN: barcode/QR yang belum di-bind selalu memakai teks desain
    if ((el.tipe === 'barcode' || el.tipe === 'qr') && !el.bind) {
      var warn = document.createElement('div');
      warn.className = 'warnBind';
      warn.textContent = '⚠';
      warn.title = 'Belum di-bind ke kolom data — isinya tetap teks desain';
      box.appendChild(warn);
    }
    // handle resize (elemen terkunci tidak punya handle)
    if (TIPE_BISA_RESIZE[el.tipe] && !el.kunci) {
      ['tl', 'tr', 'bl', 'br'].forEach(function (c) {
        var h = document.createElement('div');
        h.className = 'handle ' + c;
        h.dataset.corner = c;
        box.appendChild(h);
      });
    }
    if (el.kunci) {
      var lk = document.createElement('div');
      lk.className = 'lockMark';
      lk.textContent = '🔒';
      lk.title = 'Terkunci — buka kunci untuk menggeser';
      box.appendChild(lk);
    }
    return box;
  }

  function lebarElemenMm(el) {
    if (el.tipe === 'barcode') return null;           // auto dari isi
    if (el.tipe === 'qr') return el.sizemm || 6;
    if (el.tipe === 'text' || el.tipe === 'serial' || el.tipe === 'tanggal') return el.wmm || 10;
    return el.wmm || 10;
  }
  function tinggiElemenMm(el) {
    if (el.tipe === 'barcode') return null;
    if (el.tipe === 'qr') return el.sizemm || 6;
    if (el.tipe === 'text' || el.tipe === 'serial' || el.tipe === 'tanggal') return Math.max(el.hmm || 3, 2.2);
    return el.hmm || 3;
  }

  // Barcode tidak menyimpan ukuran di model -> kotak .el diukur dari kanvas hasil render,
  // supaya bisa diklik/tap (dulu 0×0 sehingga elemen tampak "terkunci").
  function ukurBox(el, box) {
    if (el.tipe !== 'barcode') return;
    var cv = box.querySelector('.isi canvas');
    if (cv && cv.style.width) {
      box.style.width = cv.style.width;
      box.style.height = cv.style.height;
    }
  }

  // ---------- seleksi ----------
  K.pilih = function (id) {
    if (S.pilihId === id) return;
    S.pilihId = id;
    document.querySelectorAll('#label .el').forEach(function (n) {
      n.classList.toggle('aktif', n.dataset.id === id);
    });
    K.renderDaftar();
    panggil('pilihBerubah');
  };

  K.pilihBerikut = function (arah) {
    var ids = S.tpl.elements.map(function (e) { return e.id; });
    if (!ids.length) return;
    var i = ids.indexOf(S.pilihId);
    i = (i + arah + ids.length) % ids.length;
    K.pilih(ids[i]);
  };

  K.ambil = function () { return S.tpl.elements.find(function (e) { return e.id === S.pilihId; }) || null; };

  // ---------- pointer (drag & resize) ----------
  function pasangEvent() {
    var L = $('label');
    if (!L || L.__terpasang) return;
    L.__terpasang = true;

    L.addEventListener('pointerdown', function (ev) {
      var box = ev.target.closest('.el');
      if (!box || !S) return;
      ev.preventDefault();
      var el = S.tpl.elements.find(function (e) { return e.id === box.dataset.id; });
      if (!el) return;
      K.pilih(el.id);
      if (el.kunci) { K.status(ev); return; }   // terkunci: boleh pilih, tidak boleh digeser
      var corner = ev.target.dataset && ev.target.dataset.corner;
      panggil('mulaiUbah');
      drag = {
        mode: corner ? 'resize' : 'move', corner: corner, el: el, box: box,
        x0: ev.clientX, y0: ev.clientY,
        ex: el.xmm, ey: el.ymm, ew: el.wmm || lebarElemenMm(el) || 10, eh: el.hmm || tinggiElemenMm(el) || 3
      };
      L.setPointerCapture && L.setPointerCapture(ev.pointerId);
      K.status(ev);
    });

    var gerak = function (ev) {
      if (!drag) return;
      var dx = (ev.clientX - drag.x0) / pxmm();
      var dy = (ev.clientY - drag.y0) / pxmm();
      var el = drag.el;
      if (drag.mode === 'move') {
        el.xmm = Math.max(0, snap(drag.ex + dx));
        el.ymm = Math.max(0, snap(drag.ey + dy));
      } else {
        var c = drag.corner;
        var x = drag.ex, y = drag.ey, w = drag.ew, h = drag.eh;
        if (c === 'br') { w = drag.ew + dx; h = drag.eh + dy; }
        if (c === 'bl') { x = drag.ex + dx; w = drag.ew - dx; h = drag.eh + dy; }
        if (c === 'tr') { y = drag.ey + dy; w = drag.ew + dx; h = drag.eh - dy; }
        if (c === 'tl') { x = drag.ex + dx; y = drag.ey + dy; w = drag.ew - dx; h = drag.eh - dy; }
        w = Math.max(1.5, snap(w)); h = Math.max(0.5, snap(h)); x = snap(x); y = snap(y);
        el.xmm = Math.max(0, x); el.ymm = Math.max(0, y);
        if (el.tipe === 'qr') { el.sizemm = Math.max(2, snap((w + h) / 2)); }
        else if (el.tipe !== 'barcode') { el.wmm = w; el.hmm = Math.max(0.5, h); }
      }
      tempatkan(drag.box, el);
      K.status(ev);
    };

    window.addEventListener('pointermove', gerak);
    window.addEventListener('pointerup', function () {
      if (!drag) return;
      // QR: kunci cell agar ukuran fisik mendekati kotak
      if (drag.mode === 'resize' && drag.el.tipe === 'qr') {
        var el = drag.el;
        var teks = CL.nilai.nilaiElemen(el, S.ctxData ? S.ctxData().baris : null, S.ctxData ? S.ctxData() : {}).teks;
        var modul = CL.gambar.hitungModulQR(teks, el.ecc);
        if (modul > 0) {
          var dpm = CL.units.dpm(S.tpl.label.dpi);
          var cell = Math.round((el.sizemm * dpm) / modul);
          el.cell = CL.units.clamp(cell, 1, 10);
        }
      }
      drag = null;
      K.render();
      panggil('selesaiUbah');
    });
    // hapus seleksi saat klik area kosong label
    L.addEventListener('pointerdown', function (ev) {
      if (ev.target === L) K.pilih(null);
    });
  }

  function tempatkan(box, el) {
    box.style.left = (el.xmm * pxmm()) + 'px';
    box.style.top = (el.ymm * pxmm()) + 'px';
    var w = lebarElemenMm(el), h = tinggiElemenMm(el);
    if (w !== null) box.style.width = (w * pxmm()) + 'px';
    else if (el.tipe !== 'barcode') box.style.width = '';
    if (h !== null) box.style.height = (h * pxmm()) + 'px';
    else if (el.tipe !== 'barcode') box.style.height = '';
  }

  // ---------- daftar elemen / z-order ----------
  K.renderDaftar = function () {
    var host = $('daftarElemen');
    if (!host || !S) return;
    host.innerHTML = '';
    var arr = S.tpl.elements;
    for (var i = arr.length - 1; i >= 0; i--) {  // teratas dulu
      var el = arr[i];
      (function (el, idx) {
        var chip = document.createElement('span');
        chip.className = 'chip' + (el.id === S.pilihId ? ' aktif' : '') + (el.kunci ? ' terkunci' : '');
        var isi = (el.bind ? '{' + el.bind + '}' : (el.konten || el.tipe));
        chip.textContent = (el.kunci ? '🔒 ' : '') + NAMA_TIPE[el.tipe] + ' · ' + String(isi).slice(0, 14);
        chip.title = 'Klik untuk pilih';
        chip.addEventListener('click', function () { K.pilih(el.id); });
        var naik = document.createElement('button');
        naik.className = 'naik'; naik.textContent = '▲'; naik.title = 'Ke atas (depan)';
        naik.addEventListener('click', function (e) { e.stopPropagation(); pindahZ(el, +1); });
        var turun = document.createElement('button');
        turun.className = 'turun'; turun.textContent = '▼'; turun.title = 'Ke bawah (belakang)';
        turun.addEventListener('click', function (e) { e.stopPropagation(); pindahZ(el, -1); });
        var bHapus = document.createElement('button');
        bHapus.className = 'turun'; bHapus.textContent = '✕'; bHapus.title = 'Hapus elemen';
        bHapus.addEventListener('click', function (e) { e.stopPropagation(); K.pilih(el.id); K.hapusTerpilih(); });
        chip.appendChild(document.createTextNode(' '));
        chip.appendChild(naik); chip.appendChild(turun); chip.appendChild(bHapus);
        host.appendChild(chip);
      })(el, i);
    }
  };

  function pindahZ(el, arah) {
    var arr = S.tpl.elements;
    var i = arr.indexOf(el);
    var j = i + arah;
    if (j < 0 || j >= arr.length) return;
    panggil('mulaiUbah');
    arr.splice(i, 1); arr.splice(j, 0, el);
    K.render();
    panggil('selesaiUbah');
  }

  // ---------- status bar ----------
  K.status = function (ev) {
    var s = $('statusBar');
    if (!s) return;
    var el = K.ambil();
    var z = pxmm();
    var info = 'Label ' + S.tpl.label.wmm + '×' + S.tpl.label.hmm + ' mm · ' + (z / (96 / 25.4) * 100).toFixed(0) + '%';
    if (el) {
      info = 'x ' + fmt(el.xmm) + ' · y ' + fmt(el.ymm) + ' mm' + (el.wmm ? ' · w ' + fmt(el.wmm) + ' mm' : '') +
        (el.hmm ? ' · h ' + fmt(el.hmm) + ' mm' : '') + ' | ' + (el.kunci ? '🔒 ' : '') + NAMA_TIPE[el.tipe] + ' | ' + info;
    }
    s.textContent = info;
    $('zoomLabel') && ($('zoomLabel').textContent = (z / (96 / 25.4) * 100).toFixed(0) + '%');
  };
  function fmt(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }

  // ---------- zoom ----------
  K.setPxmm = function (v) {
    S.pxmm = CL.units.clamp(v, 0.8, 24);
    K.render();
    panggil('zoomBerubah');
  };
  K.zoomFaktor = function (f) { K.setPxmm(pxmm() * f); };

  K.fit = function () {
    var wrap = $('kanvasWrap');
    if (!wrap || !S) return;
    var tersedia = Math.max(80, wrap.clientWidth - 56);
    var z = (tersedia / S.tpl.label.wmm);
    z = Math.min(z, Math.max(1, (wrap.clientHeight - 56) / S.tpl.label.hmm));
    K.setPxmm(CL.units.clamp(z, 0.8, 24));
  };

  // ---------- operasi elemen ----------
  K.tambah = function (tipe) {
    panggil('mulaiUbah');
    var el = CL.model.elemenBaru(tipe, 1.5, 1.5 + (S.tpl.elements.length % 5) * 2.5);
    if (tipe === 'qr') { el.xmm = 24; el.ymm = 5; }
    S.tpl.elements.push(el);
    S.pilihId = el.id;
    K.render();
    panggil('selesaiUbah');
    panggil('pilihBerubah');
    return el;
  };

  K.hapusTerpilih = function () {
    var el = K.ambil();
    if (!el) return;
    panggil('mulaiUbah');
    var i = S.tpl.elements.indexOf(el);
    S.tpl.elements.splice(i, 1);
    S.pilihId = null;
    K.render();
    panggil('selesaiUbah');
    panggil('pilihBerubah');
  };

  K.duplikatTerpilih = function () {
    var el = K.ambil();
    if (!el) return;
    panggil('mulaiUbah');
    var baru = CL.model.salin(el);
    baru.id = CL.model.uid('e');
    baru.xmm = CL.units.clamp(el.xmm + 1, 0, S.tpl.label.wmm);
    baru.ymm = CL.units.clamp(el.ymm + 1, 0, S.tpl.label.hmm);
    S.tpl.elements.push(baru);
    S.pilihId = baru.id;
    K.render();
    panggil('selesaiUbah');
    panggil('pilihBerubah');
  };

  K.nudge = function (dxMM, dyMM) {
    var el = K.ambil();
    if (!el) return;
    if (el.kunci) { CL.app.toast('🔒 Elemen terkunci — buka dulu kuncinya'); return; }
    panggil('mulaiUbah');
    el.xmm = Math.max(0, Math.round((el.xmm + dxMM) * 100) / 100);
    el.ymm = Math.max(0, Math.round((el.ymm + dyMM) * 100) / 100);
    K.render();
    panggil('selesaiUbah');
  };

  K.renderUlangIsi = function () {
    // update isi tanpa mengubah ukuran/posisi (dipakai setelah ganti data/properti ringan)
    if (!S || !S.tpl) return;
    S.tpl.elements.forEach(function (el) {
      var box = document.querySelector('#label .el[data-id="' + el.id + '"]');
      if (!box) return;
      var lama = box.querySelector('.isi');
      if (lama) {
        box.replaceChild(CL.gambar.elemenDom(el, S.tpl, S.ctxData ? S.ctxData() : {}, pxmm()), lama);
        ukurBox(el, box);
      }
    });
    K.renderDaftar();
    K.status();
  };

})(typeof window !== 'undefined' ? window : this);
