/* app.js — kontroler utama: state, storage, tab, halaman, modal, keyboard. Browser-only. */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  var A = CL.app = {};

  var KUNCI_TPL = 'cetaklabel.templates.v1';
  var KUNCI_AKTIF = 'cetaklabel.aktif.v1';

  var S = { tpl: null, pilihId: null, pilihIds: [], pxmm: 4, grid: true, snap: true, data: null, pilih: {}, undo: [], redo: [], sheets: null, pratinjauIdx: 0, cari: '', dataScroll: 0, rowH: 30, _start: -1, _scrollTick: false };
  A.S = S;

  function $(id) { return document.getElementById(id); }

  // ---------- util ----------
  function bacaLokal(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function tulisLokal(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { A.toast('Gagal simpan lokal: ' + e.message, 'err'); } }

  A.toast = function (pesan, tipe) {
    var d = document.createElement('div');
    d.className = 'toast' + (tipe ? ' ' + tipe : '');
    d.textContent = pesan;
    $('toastWrap').appendChild(d);
    setTimeout(function () { d.remove(); }, 4200);
  };

  A.logCetak = function (baris) {
    var host = $('logCetak');
    if (!host) return;
    var t = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    var barisSemua = host.textContent === '' ? [] : host.textContent.split('\n');
    barisSemua.push('[' + p(t.getHours()) + ':' + p(t.getMinutes()) + ':' + p(t.getSeconds()) + '] ' + baris);
    while (barisSemua.length > 300) barisSemua.shift();
    host.textContent = barisSemua.join('\n');
    host.scrollTop = host.scrollHeight;
  };

  // ---------- storage template ----------
  A.daftarTpl = function () { return bacaLokal(KUNCI_TPL, []); };
  function simpanDaftar(l) { tulisLokal(KUNCI_TPL, l); }
  A.simpanSegera = function () {
    if (!S.tpl) return;
    S.tpl.ubah = Date.now();
    var list = A.daftarTpl();
    var i = -1;
    list.forEach(function (t, j) { if (t.id === S.tpl.id) i = j; });
    var salinan = CL.model.salin(S.tpl);
    if (i >= 0) list[i] = salinan; else list.push(salinan);
    simpanDaftar(list);
    tulisLokal(KUNCI_AKTIF, S.tpl.id);
    $('infoTplTop').textContent = '· ' + S.tpl.name;
  };
  var simpanTimer = null;
  A.simpanDebounce = function () { clearTimeout(simpanTimer); simpanTimer = setTimeout(A.simpanSegera, 600); };

  function bukaTpl(tpl) {
    S.tpl = CL.model.migrasi(CL.model.salin(tpl));
    S.pilihId = null; S.pilihIds = []; S.undo = []; S.redo = [];
    A.simpanSegera();
    renderSemua();
    CL.kanvas.fit();
  }
  A.bukaTpl = bukaTpl;

  // ---------- undo/redo ----------
  function snapshot() { return JSON.stringify(S.tpl); }
  A.pushUndo = function () { S.undo.push(snapshot()); if (S.undo.length > 100) S.undo.shift(); S.redo.length = 0; };
  function terapkan(json) {
    S.tpl = CL.model.migrasi(JSON.parse(json));
    if (!S.tpl.elements.some(function (e) { return e.id === S.pilihId; })) S.pilihId = null;
    if (S.pilihIds) S.pilihIds = S.pilihIds.filter(function (id) {
      return S.tpl.elements.some(function (e) { return e.id === id; });
    });
    if (S.pilihIds.indexOf(S.pilihId) === -1) S.pilihId = S.pilihIds[0] || null;
    renderSemua(); A.simpanDebounce();
  }
  A.undo = function () { if (!S.undo.length) return; S.redo.push(snapshot()); terapkan(S.undo.pop()); };
  A.redo = function () { if (!S.redo.length) return; S.undo.push(snapshot()); terapkan(S.redo.pop()); };

  // ---------- konteks data utk pratinjau kanvas ----------
  // Baris yang boleh ditampilkan pratinjau: TERCENTANG **dan** cocok pencarian (kalau ada).
  // Sengaja memakai barisAsli + filter yang sama dengan tabel Data, supaya pratinjau
  // selalu sinkron dengan yang dilihat user (termasuk setelah filter/centang berubah).
  function indeksPratinjau() {
    var out = [];
    if (!S.data) return out;
    var q = (S.cari || '').trim().toLowerCase();
    S.data.rows.forEach(function (r, i) {
      if (!S.pilih[String(i)]) return;
      if (q && !barisAda(i, q)) return;
      out.push(i);
    });
    return out;
  }
  function barisPratinjau() {
    var peta = (S.tpl && S.tpl.bindings) || {};
    return indeksPratinjau().map(function (i) {
      var src = S.data.rows[i], o = { __kopi: src.__kopi };
      Object.keys(peta).forEach(function (k) {
        var kolom = peta[k];
        if (kolom) o[k] = src[kolom];
      });
      return o;
    });
  }
  A.indeksPratinjau = indeksPratinjau;
  A.barisPratinjau = barisPratinjau;

  function ctxData() {
    var baris = barisPratinjau();
    if (!baris.length) return { baris: null, no: 1, serial: 1, tanggal: new Date() };
    var i = Math.min(Math.max(0, S.pratinjauIdx || 0), baris.length - 1);
    var asli = indeksPratinjau();
    return { baris: baris[i], no: (asli[i] || 0) + 1, serial: i + 1, tanggal: new Date() };
  }
  S.ctxData = ctxData;

  // ---------- bar pratinjau data (◀ ▶ antar baris tercentang & cocok cari) ----------
  function renderPvBar() {
    var info = $('pvInfo'), sku = $('pvSku'), bPrev = $('btPvPrev'), bNext = $('btPvNext');
    if (!info) return;
    var baris = barisPratinjau();
    if (!baris.length) {
      info.textContent = (S.data ? 'Tidak ada baris tercentang yang cocok' : 'Pratinjau: tanpa data — impor & centang baris di tab Data');
      if (sku) sku.textContent = '';
      if (bPrev) { bPrev.disabled = true; bNext.disabled = true; }
      return;
    }
    var i = Math.min(Math.max(0, S.pratinjauIdx || 0), baris.length - 1);
    S.pratinjauIdx = i;
    info.textContent = 'Baris ' + (i + 1) + ' / ' + baris.length + ((S.cari || '').trim() ? ' · cari' : '');
    if (sku) {
      var b = baris[i] || {};
      var tampil = [b.sku, b.nama, b.varian].filter(function (v) { return v; }).join(' · ');
      if (!tampil) tampil = Object.keys(b).filter(function (k) { return k !== '__kopi' && b[k]; }).map(function (k) { return b[k]; }).join(' · ');
      sku.textContent = 'no. ' + (indeksPratinjau()[i] + 1) + (tampil ? ' · ' + tampil.slice(0, 60) : '');
    }
    if (bPrev) { bPrev.disabled = false; bNext.disabled = false; }
  }
  A.renderPvBar = renderPvBar;

  // Segarkan semua yang bergantung pada baris pratinjau (bar, kanvas, panel properti).
  function segarkanSemua() {
    renderPvBar();
    CL.kanvas.renderUlangIsi();
    CL.properti.render();
  }
  A.segarkanSemua = segarkanSemua;

  function pvPindah(delta) {
    var baris = barisPratinjau();
    if (!baris.length) return;
    S.pratinjauIdx = (Math.min(Math.max(0, S.pratinjauIdx || 0), baris.length - 1) + delta + baris.length) % baris.length;
    CL.kanvas.renderUlangIsi();
    CL.properti.render();
    renderPvBar();
  }

  // ---------- render semua ----------
  function renderSemua() {
    CL.kanvas.render();
    CL.properti.render();
    renderPengaturan();
    renderCetak();
    renderData();
    renderTemplate();
    renderPvBar();
  }
  A.renderSemua = renderSemua;

  // ---------- tab ----------
  function pindahTab(nama) {
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.tab === nama); });
    document.querySelectorAll('.page').forEach(function (p) { p.classList.toggle('aktif', p.id === 'page-' + nama); });
    if (nama === 'desain') requestAnimationFrame(function () { CL.kanvas.render(); });
    if (nama === 'desain') renderPvBar();
    if (nama === 'data') renderData();
    if (nama === 'cetak') {
      renderCetak();
      updateOpsiJalur();
      if (!cekBridgeSudah) { cekBridgeSudah = true; setTimeout(function () { CL.cetak.cekBridge(); }, 120); }
    }
    if (nama === 'pengaturan') renderPengaturan();
    if (nama === 'template') renderTemplate();
  }

  // ---------- halaman DATA ----------
  // Cari teks di seluruh kolom baris i (kecuali __kopi)
  function barisAda(i, q) {
    var r = S.data && S.data.rows && S.data.rows[i];
    if (!r) return false;
    for (var k in r) {
      if (k === '__kopi') continue;
      var v = r[k];
      if (v == null) continue;
      var s = (v instanceof Date) ? (v.getDate() + '-' + (v.getMonth() + 1) + '-' + v.getFullYear()) : String(v);
      if (s.toLowerCase().indexOf(q) !== -1) return true;
    }
    return false;
  }

  A.barisAda = barisAda;

  // Baris spacer untuk virtual scroll. PENTING: harus berisi <td> —
  // <tr style="height:..."> tanpa sel TIDAK dirender tinggi oleh browser.
  function spacerRow(px, kolom) {
    var tr = document.createElement('tr');
    tr.className = 'spacer';
    var td = document.createElement('td');
    td.colSpan = kolom;
    td.style.height = Math.max(0, Math.round(px)) + 'px';
    td.style.padding = '0';
    td.style.border = '0';
    tr.appendChild(td);
    return tr;
  }

  A.renderData = function () {
    var host = $('petaBody');
    if (!host) return;
    var tpl = S.tpl;
    host.innerHTML = '';
    var kunci = Object.keys(tpl.bindings || {});
    if (!kunci.length) {
      host.innerHTML = '<p class="muted">Template belum punya kunci data.</p>';
    }
    kunci.forEach(function (k) {
      var baris = document.createElement('div');
      baris.className = 'prow';
      var l = document.createElement('label');
      l.textContent = k;
      baris.appendChild(l);
      var sel = document.createElement('select');
      var opt0 = document.createElement('option');
      opt0.value = ''; opt0.textContent = '— belum dipetakan —';
      sel.appendChild(opt0);
      var header = S.data ? S.data.header : [];
      header.forEach(function (h) {
        var op = document.createElement('option');
        op.value = h; op.textContent = h;
        if (String(tpl.bindings[k]) === String(h)) op.selected = true;
        sel.appendChild(op);
      });
      sel.addEventListener('change', function () {
        A.pushUndo();
        tpl.bindings[k] = sel.value;
        A.simpanDebounce(); renderData(); renderCetak();
        segarkanSemua();
      });
      baris.appendChild(sel);
      host.appendChild(baris);
    });
    var tambah = document.createElement('button');
    tambah.className = 'kecilbtn'; tambah.textContent = '＋ kunci baru';
    tambah.addEventListener('click', function () {
      var nama = prompt('Nama kunci (contoh: harga):', '');
      if (!nama) return;
      nama = String(nama).trim().toLowerCase().replace(/\s+/g, '_');
      if (!nama) return;
      A.pushUndo();
      tpl.bindings[nama] = S.data ? (CL.data.autoCocok(nama, S.data.header) || '') : '';
      A.simpanSegera(); renderData(); CL.properti.render();
    });
    host.appendChild(tambah);

    // tabel data
    var wrap = $('tabelDataWrap');
    wrap.innerHTML = '';
    var info = $('infoJumlah');
    if (!S.data || !S.data.rows.length) {
      wrap.innerHTML = '<p class="muted">Tidak ada data.</p>';
      if (info) info.textContent = '';
      return;
    }
    var terpilih = S.data.rows.filter(function (r, i) { return S.pilih[String(i)]; }).length;
    var q = (S.cari || '').trim().toLowerCase();
    var semuaIdx = S.data.rows.map(function (_, i) { return i; });
    var cocok = q ? semuaIdx.filter(function (i) { return barisAda(i, q); }) : semuaIdx;
    var total = cocok.length;
    info.textContent = '· ' + S.data.rows.length + ' baris · terpilih ' + terpilih +
      (q ? ' · ' + total + ' cocok "' + (S.cari || '').trim() + '"' : '');

    // --- virtual scroll: hanya ~70 baris dirender, sisanya di spacer ---
    var rowH = S.rowH || 30;
    var start = Math.max(0, Math.min(Math.max(0, total - 1), Math.floor((S.dataScroll || 0) / rowH) - 8));
    var end = Math.min(total, start + 70);
    S._start = start;

    var tabel = document.createElement('table');
    tabel.className = 'dt';
    var thead = document.createElement('thead');
    var trh = document.createElement('tr');
    var thCek = document.createElement('th');
    var cbAll = document.createElement('input');
    cbAll.type = 'checkbox';
    cbAll.checked = total > 0 && cocok.every(function (i) { return S.pilih[String(i)]; });
    cbAll.title = 'Pilih / lepas semua baris (atau hasil pencarian)';
    cbAll.addEventListener('change', function () {
      cocok.forEach(function (i) { S.pilih[String(i)] = cbAll.checked; });
      renderData(); renderCetak(); segarkanSemua();
    });
    thCek.appendChild(cbAll); trh.appendChild(thCek);
    ['kopi', '#'].concat(S.data.header).forEach(function (h) {
      var th = document.createElement('th');
      th.textContent = h;
      trh.appendChild(th);
    });
    thead.appendChild(trh); tabel.appendChild(thead);

    var tb = document.createElement('tbody');
    if (start > 0) tb.appendChild(spacerRow(start * rowH, S.data.header.length + 3));
    cocok.slice(start, end).forEach(function (i) {
      var r = S.data.rows[i];
      var tr = document.createElement('tr');
      if (S.pilih[String(i)]) tr.className = 'barisAktif';
      var tdCek = document.createElement('td');
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = !!S.pilih[String(i)];
      cb.addEventListener('change', function () {
        S.pilih[String(i)] = cb.checked;
        tr.classList.toggle('barisAktif', cb.checked);
        renderData(); renderCetak();
        segarkanSemua();
      });
      tdCek.appendChild(cb); tr.appendChild(tdCek);
      var tdKopi = document.createElement('td');
      var inK = document.createElement('input');
      inK.type = 'number'; inK.min = 1;
      inK.value = r.__kopi || '';
      inK.placeholder = String($('kopiDefault').value || 1);
      inK.addEventListener('change', function () {
        r.__kopi = parseInt(inK.value, 10) || '';
        renderCetak();
      });
      tdKopi.appendChild(inK); tr.appendChild(tdKopi);
      var tdNo = document.createElement('td');
      tdNo.textContent = String(i + 1);
      tr.appendChild(tdNo);
      S.data.header.forEach(function (h) {
        var td = document.createElement('td');
        var v = r[h];
        td.textContent = v instanceof Date ? (v.getDate() + '-' + (v.getMonth() + 1) + '-' + v.getFullYear()) : String(v === undefined ? '' : v).slice(0, 40);
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    if (end < total) tb.appendChild(spacerRow((total - end) * rowH, S.data.header.length + 3));
    tabel.appendChild(tb);
    wrap.appendChild(tabel);
    if (!total) {
      var k0 = document.createElement('p');
      k0.className = 'muted';
      k0.textContent = 'Tidak ada baris yang cocok dengan pencarian.';
      wrap.appendChild(k0);
    }

    // ukur tinggi baris asli (biar hitungan scroll akurat)
    var barisReal = tb.querySelector('tr:not(.spacer)');
    if (barisReal) { var hh = Math.round(barisReal.getBoundingClientRect().height); if (hh > 10) S.rowH = hh; }

    // scroll: geser jendela baris (render ulang hanya bila jendela berubah).
    // CATATAN: pakai setTimeout, BUKAN requestAnimationFrame — rAF beku saat tab tidak terlihat.
    wrap.onscroll = function () {
      var st = wrap.scrollTop;
      var stRow = Math.max(0, Math.floor(st / (S.rowH || 30)) - 8);
      if (stRow !== S._start) {
        S.dataScroll = st;
        var now = Date.now();
        if (!S._scrollTick || now - (S._scrollAt || 0) > 80) {
          S._scrollTick = true; S._scrollAt = now;
          setTimeout(function () { S._scrollTick = false; renderData(); }, 0);
        }
      }
    };
    if (Math.abs(wrap.scrollTop - (S.dataScroll || 0)) > 2) wrap.scrollTop = S.dataScroll || 0;
  };

  function muatTabel(tabel, namaSumber) {
    S.data = CL.data.dariTabel(tabel);
    S.pilih = {};
    S.data.rows.forEach(function (r, i) { S.pilih[String(i)] = true; });
    // auto-petakan kunci yang belum ada
    Object.keys(S.tpl.bindings || {}).forEach(function (k) {
      if (!S.tpl.bindings[k]) {
        var auto = CL.data.autoCocok(k, S.data.header);
        if (auto) S.tpl.bindings[k] = auto;
      }
    });
    $('infoData').innerHTML = '📄 <b>' + namaSumber + '</b> — ' + S.data.rows.length + ' baris · ' + S.data.header.length + ' kolom';
    S.pratinjauIdx = 0;
    S.cari = ''; S.dataScroll = 0; S._start = -1;
    var ci = $('cariData'); if (ci) ci.value = '';
    A.simpanDebounce();
    renderData(); renderCetak();
    segarkanSemua();
    A.toast('Data dimuat: ' + S.data.rows.length + ' baris', 'ok');
  }
  A.muatTabel = muatTabel;

  function isiPilihSheet(sheets, namaFile) {
    var wrapSel = $('pilihSheetWrap');
    var sel = $('pilihSheet');
    sel.innerHTML = '';
    Object.keys(sheets).forEach(function (n) {
      var op = document.createElement('option');
      op.value = n; op.textContent = n;
      sel.appendChild(op);
    });
    wrapSel.style.display = '';
    var pertama = Object.keys(sheets)[0];
    sel.value = pertama;
    S.sheets = sheets;
    muatTabel(sheets[pertama], namaFile + ' › ' + pertama);
  }

  // ---------- halaman CETAK ----------
  A.renderCetak = function () {
    var host = $('ringkasanCetak');
    if (!host) return;
    if (!S.data || !S.data.rows.length) {
      host.innerHTML = '<p>Belum ada data. Buka tab <b>Data</b> untuk impor Excel/CSV.</p>';
      return;
    }
    var h = CL.cetak.hitungan();
    var kolomKosong = Object.keys(S.tpl.bindings || {}).filter(function (k) { return !S.tpl.bindings[k]; });
    host.innerHTML =
      '<p><b>' + h.label + ' label</b> dari ' + h.baris + ' baris terpilih' +
      ' · <b>' + h.kertas + '</b> baris kertas' +
      ' · ≈ ' + Math.round(h.panjangMm) + ' mm kertas</p>' +
      (kolomKosong.length ? '<p class="isu warning">Kunci belum dipetakan: ' + kolomKosong.join(', ') + '</p>' : '') +
      '<p class="muted kecil">' + (h.mode === 'sama' ? 'Mode: 1 data / baris kertas (sama × kolom)' : 'Mode: ' + (parseInt(S.tpl.label.kolom, 10) || 1) + ' data berbeda per baris kertas') + '</p>';
  };

  // ---------- halaman PENGATURAN ----------
  function barisForm(labelTeks, input) {
    var d = document.createElement('div');
    d.className = 'prow';
    var l = document.createElement('label');
    l.textContent = labelTeks;
    d.appendChild(l); d.appendChild(input);
    return d;
  }
  function numField(val, step, cb) {
    var i = document.createElement('input');
    i.type = 'number'; i.step = step; i.value = val;
    i.addEventListener('change', function () {
      A.pushUndo();
      cb(parseFloat(i.value));
      A.selesaiSetelan();
    });
    return i;
  }
  function selField(opsi, val, cb) {
    var s = document.createElement('select');
    opsi.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o[0]; op.textContent = o[1];
      if (String(o[0]) === String(val)) op.selected = true;
      s.appendChild(op);
    });
    s.addEventListener('change', function () {
      A.pushUndo();
      cb(s.value);
      A.selesaiSetelan();
    });
    return s;
  }
  A.selesaiSetelan = function () {
    A.simpanDebounce();
    CL.kanvas.render();
    CL.properti.render();
    renderCetak();
    renderPengaturan();
  };

  A.renderPengaturan = function () {
    var host = $('setLabel');
    if (!host || !S.tpl) return;
    host.innerHTML = '';
    var L = S.tpl.label;
    host.appendChild(barisForm('Lebar label (mm)', numField(L.wmm, 0.5, function (v) { L.wmm = Math.max(5, v); })));
    host.appendChild(barisForm('Tinggi label (mm)', numField(L.hmm, 0.5, function (v) { L.hmm = Math.max(5, v); })));
    host.appendChild(barisForm('Gap Y — antar baris (mm)', numField(L.gapYmm, 0.5, function (v) { L.gapYmm = Math.max(0, v); })));
    host.appendChild(barisForm('Sensor', selField([['gap', 'Gap (label die-cut)'], ['bline', 'Black mark'], ['none', 'Continuous (tanpa sensor)']], L.sensor, function (v) { L.sensor = v; })));
    host.appendChild(barisForm('Jumlah kolom (roll)', numField(L.kolom, 1, function (v) { L.kolom = Math.max(1, Math.min(6, parseInt(v, 10) || 1)); })));
    host.appendChild(barisForm('Gap X — antar kolom (mm)', numField(L.gapXmm, 0.5, function (v) { L.gapXmm = Math.max(0, v); })));
    host.appendChild(barisForm('Margin kiri x0 (mm)', numField(L.x0mm, 0.5, function (v) { L.x0mm = Math.max(0, v); })));
    host.appendChild(barisForm('Lebar media total (mm)', numField(L.mediaWmm, 1, function (v) { L.mediaWmm = Math.max(5, v); })));
    host.appendChild(barisForm('DPI', selField([[203, '203 (8 dot/mm)'], [300, '300']], L.dpi, function (v) { L.dpi = parseInt(v, 10); })));
    host.appendChild(barisForm('Arah cetak', selField([[1, '1'], [0, '0']], L.direction, function (v) { L.direction = parseInt(v, 10); })));
    host.appendChild(barisForm('Density (0–15)', numField(L.density, 1, function (v) { L.density = Math.max(0, Math.min(15, v)); })));
    host.appendChild(barisForm('Speed (1–5)', numField(L.speed, 1, function (v) { L.speed = Math.max(1, Math.min(5, v)); })));
    host.appendChild(barisForm('Offset feed (mm)', numField(L.offsetmm, 0.1, function (v) { L.offsetmm = v || 0; })));
    host.appendChild(barisForm('Codepage', selField([[1252, '1252 (Latin)'], [437, '437'], [850, '850'], [1250, '1250'], [1257, '1257']], L.codepage, function (v) { L.codepage = parseInt(v, 10); })));
    // isu validasi
    var isu = CL.model.cekTpl(S.tpl);
    var hostIsu = document.createElement('div');
    if (!isu.length) {
      hostIsu.className = 'isu ok';
      hostIsu.textContent = '• Pengaturan label OK';
    } else {
      hostIsu.className = 'isu warning';
      hostIsu.textContent = '• ' + isu.map(function (x) { return x.pesan; }).slice(0, 4).join(' · ');
    }
    host.appendChild(hostIsu);
  };

  // ---------- halaman TEMPLATE ----------
  A.renderTemplate = function () {
    var host = $('daftarTpl');
    host.innerHTML = '';
    var list = A.daftarTpl();
    if (!list.length) { host.innerHTML = '<p class="muted">Belum ada template.</p>'; return; }
    list.sort(function (a, b) { return (b.ubah || 0) - (a.ubah || 0); });
    list.forEach(function (t) {
      var d = document.createElement('div');
      d.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid #eef2f7';
      var nama = document.createElement('b');
      nama.textContent = t.name + (t.id === S.tpl.id ? ' •' : '');
      d.appendChild(nama);
      var info = document.createElement('span');
      info.className = 'muted kecil';
      info.textContent = t.label.wmm + '×' + t.label.hmm + ' mm · ' + (t.elements || []).length + ' elemen · ' + (t.ubah ? new Date(t.ubah).toLocaleDateString('id-ID') : '');
      d.appendChild(info);
      [['Buka', function () { bukaTpl(t); pindahTab('desain'); A.toast('Template dibuka: ' + t.name, 'ok'); }],
       ['Ubah nama', function () {
         var n = prompt('Nama template:', t.name);
         if (!n) return;
         var l2 = A.daftarTpl();
         l2.forEach(function (x) { if (x.id === t.id) x.name = n; });
         simpanDaftar(l2);
         if (S.tpl.id === t.id) { S.tpl.name = n; A.simpanSegera(); }
         renderTemplate(); $('infoTplTop').textContent = '· ' + S.tpl.name;
       }],
       ['Duplikat', function () {
         var l2 = A.daftarTpl();
         var salin = CL.model.salin(t);
         salin.id = CL.model.uid('tpl');
         salin.name = t.name + ' (salinan)';
         l2.push(salin);
         simpanDaftar(l2); renderTemplate(); A.toast('Diduplikat', 'ok');
       }],
       ['Ekspor', function () {
         var b = new Blob([CL.model.keJSON(t)], { type: 'application/json' });
         var a = document.createElement('a');
         a.href = URL.createObjectURL(b);
         a.download = 'template_' + String(t.name).toLowerCase().replace(/[^\w\-]+/g, '-') + '.json';
         document.body.appendChild(a); a.click();
         setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
       }],
       ['Hapus', function () {
         if (!confirm('Hapus template "' + t.name + '"? Tidak bisa dibatalkan.')) return;
         var l2 = A.daftarTpl().filter(function (x) { return x.id !== t.id; });
         simpanDaftar(l2);
         if (S.tpl.id === t.id) {
           if (l2.length) bukaTpl(l2[0]);
           else { S.tpl = CL.model.templateBaru(); A.simpanSegera(); renderSemua(); }
         }
         renderTemplate(); A.toast('Template dihapus');
       }]
      ].forEach(function (aksi) {
        var b = document.createElement('button');
        b.className = 'kecilbtn' + (aksi[0] === 'Hapus' ? ' danger' : '');
        b.textContent = aksi[0];
        b.addEventListener('click', aksi[1]);
        d.appendChild(b);
      });
      host.appendChild(d);
    });
  };

  // alias lokal supaya pemanggilan bare (renderData(), renderCetak(), …) valid
  var renderData = A.renderData, renderCetak = A.renderCetak,
      renderPengaturan = A.renderPengaturan, renderTemplate = A.renderTemplate;

  // ---------- opsi jalur cetak langsung (M2) ----------
  var cekBridgeSudah = false;
  var PETUNJUK = {
    'unduh': 'Unduh .prn — kirim ke printer memakai tool vendor, tool raw, atau lewat jembatan (di bawah).',
    'gambar': 'Jembatan mencetak lewat driver Windows (PIL+GDI) — hasil layout sama dengan pratinjau/dialog cetak. Pilih nama printer yang sama.',
    'bridge-spool': 'Butuh <b>bridge.py</b> di PC: <code>python3 bridge/bridge.py</code> — Windows juga perlu <code>pip install pywin32</code>. Mengirim lewat driver printer (datatype RAW).',
    'bridge-tcp': 'Butuh bridge.py. Printer harus di jaringan yang sama — isi IP printer TR110 (port 9100).',
    'usb': 'WebUSB — hanya Chrome/Edge desktop. Di Windows sering diblok driver vendor → pakai Jembatan USB saja.',
    'dialog': 'Dialog cetak browser — untuk uji skala. Pastikan: skala 100%, margin None, dan printer yang benar.'
  };
  function updateOpsiJalur() {
    var j = $('jalurCetak') ? $('jalurCetak').value : 'unduh';
    var spool = $('opsiSpool'), tcp = $('opsiTcp'), pet = $('bridgePetunjuk');
    if (spool) spool.style.display = (j === 'bridge-spool' || j === 'gambar') ? '' : 'none';
    if (tcp) tcp.style.display = (j === 'bridge-tcp') ? '' : 'none';
    if (pet) pet.innerHTML = PETUNJUK[j] || '';
  }
  A.updateOpsiJalur = updateOpsiJalur;

  function renderPresetSelect() {
    var sel = $('presetBaru');
    sel.innerHTML = '';
    CL.model.PRESETS.forEach(function (p) {
      var op = document.createElement('option');
      op.value = p.id; op.textContent = p.nama;
      sel.appendChild(op);
    });
  }

  // ---------- modal ----------
  A.modal = function (judul, isi) {
    $('modalJudul').textContent = judul;
    var b = $('modalBody');
    b.innerHTML = '';
    isi(b);
    $('modal').classList.remove('sembunyi');
  };
  A.tutupModal = function () { $('modal').classList.add('sembunyi'); };

  A.modalTspl = function (teks) {
    A.modal('Perintah TSPL', function (b) {
      var pre = document.createElement('pre');
      pre.className = 'tspl';
      pre.textContent = teks;
      b.appendChild(pre);
      var aksi = document.createElement('div');
      aksi.className = 'barisaksi';
      var bSalin = document.createElement('button');
      bSalin.className = 'kecilbtn'; bSalin.textContent = '📋 Salin';
      bSalin.addEventListener('click', function () {
        if (navigator.clipboard) navigator.clipboard.writeText(teks).then(function () { A.toast('Disalin', 'ok'); });
      });
      var bTutup = document.createElement('button');
      bTutup.className = 'kecilbtn'; bTutup.textContent = 'Tutup';
      bTutup.addEventListener('click', A.tutupModal);
      aksi.appendChild(bSalin); aksi.appendChild(bTutup);
      b.appendChild(aksi);
    });
  };

  // Simulator: parse TSPL → kanvas (hasil cetakan tanpa perlu printer)
  A.modalSimulator = function () {
    var baris = [];
    try { baris = CL.cetak.barisData(); } catch (e) { baris = []; }
    A.modal('🎞 Simulator — hasil perintah TSPL', function (b) {
      var info = document.createElement('p');
      info.className = 'muted kecil';
      b.appendChild(info);
      var gal = document.createElement('div');
      gal.className = 'simGaleri';
      b.appendChild(gal);
      // kontrol zoom (render 1 dot = 1 px; layar zoom memperbesar)
      var zoom = 2;
      var zs = document.createElement('div');
      zs.className = 'barisaksi kecil';
      ['1×', '2×', '4×'].forEach(function (z) {
        var btn = document.createElement('button');
        btn.className = 'kecilbtn' + (z === '2×' ? ' utama2' : '');
        btn.textContent = 'Zoom ' + z;
        btn.addEventListener('click', function () {
          zoom = parseInt(z, 10);
          isiGaleri();
        });
        zs.appendChild(btn);
      });
      b.appendChild(zs);
      var galIsi = document.createElement('div');
      b.appendChild(galIsi);

      var hasil = null;
      function isiGaleri() {
        if (!hasil) return;
        galIsi.innerHTML = '';
        hasil.kanvas.forEach(function (c) {
          var bungkus = document.createElement('div');
          bungkus.className = 'simItem';
          c.style.width = (c.width / zoom) + 'px';
          c.style.height = (c.height / zoom) + 'px';
          bungkus.appendChild(c);
          galIsi.appendChild(bungkus);
        });
        if (!hasil.kanvas.length) galIsi.innerHTML = '<p class="muted">Tidak ada perintah gambar (label kosong?).</p>';
        hasil.peringatan.slice(0, 6).forEach(function (x) {
          var d = document.createElement('div');
          d.className = 'isu warning';
          d.textContent = '• ' + x;
          galIsi.appendChild(d);
        });
      }

      CL.cetak.siapkanGambar(S.tpl).then(function () {
        var masuk = baris.length ? baris : [null];
        var o = {};
        var sel = $('modeBaris');
        if (sel) o.modeBaris = sel.value;
        var j = CL.tspl.genJob(S.tpl, masuk, o);
        hasil = CL.simulator.jalankan(j.teks, S.tpl.label.dpi, 24);
        var h = hasil;
        info.textContent = h.label + ' label pada job · media ' + h.header.wmm + '×' + h.header.hmm + ' mm · gap ' + h.header.gap + ' mm · density ' + h.header.density + ' · speed ' + h.header.speed;
        isiGaleri();
      });
    });
  };

A.modalPratinjau = function () {
    var tpl = S.tpl;
    var cd = ctxData();
    A.modal('Pratinjau (≈1:1, dot)', function (b) {
      var wrap = document.createElement('div');
      wrap.className = 'pratinjauWrap';
      b.appendChild(wrap);
      var d = CL.tspl.dimensi(tpl);
      var pxPerDot = Math.max(1.5, Math.min(4, (Math.min(window.innerWidth * 0.86, 700)) / d.wDots));
      CL.gambar.pramuatSemua(tpl).then(function () {
        wrap.appendChild(CL.gambar.labelDom(tpl, cd, pxPerDot));
        var info = document.createElement('div');
        info.className = 'muted kecil';
        info.textContent = 'Label ' + tpl.label.wmm + '×' + tpl.label.hmm + ' mm = ' + d.wDots + '×' + d.hDots + ' dot @' + tpl.label.dpi + 'dpi · media ' + d.mediaWmm + ' mm';
        wrap.appendChild(info);
        var isu = CL.model.cekTpl(tpl);
        tpl.elements.forEach(function (el) {
          if (el.tipe === 'barcode' || el.tipe === 'qr') {
            var teks = CL.nilai.nilaiElemen(el, cd.baris, cd).teks;
            CL.model.cekKonten(el, teks).forEach(function (x) { isu.push({ level: x.level === 'error' ? 'error' : 'warning', pesan: el.tipe + ': ' + x.pesan }); });
          }
        });
        isu.slice(0, 6).forEach(function (x) {
          var t = document.createElement('div');
          t.className = 'isu ' + (x.level === 'error' ? 'error' : 'warning');
          t.textContent = '• ' + x.pesan;
          wrap.appendChild(t);
        });
        var catatan = document.createElement('div');
        catatan.className = 'muted kecil';
        catatan.textContent = 'Catatan: font di preview adalah aproksimasi — verifikasi ukuran final lewat tes cetak.';
        wrap.appendChild(catatan);
      });
    });
  };

  // ---------- pasang event ----------
  // Tombol kunci: label ikut keadaan elemen terpilih (dipanggil dari kanvas & app).
  // WAJIB di scope modul — sebelumnya tersangkut di dalam pasangEvent() sehingga
  // callback pilihBerubah (scope lain) melempar ReferenceError dan membatalkan
  // seluruh handler pointerdown → elemen tidak bisa digeser.
  function updateTombolKunci() {
    try {
      var el = CL.kanvas.ambil();
      var b = $('btKunci');
      if (!b) return;
      b.textContent = (el && el.kunci) ? '🔓 Buka kunci' : '🔒 Kunci elemen';
      b.classList.toggle('kunciAktif', !!(el && el.kunci));
    } catch (e) { /* tombol tidak ada di halaman ini */ }
  }

  function pasangEvent() {
    document.querySelectorAll('#tabs button').forEach(function (b) {
      b.addEventListener('click', function () { pindahTab(b.dataset.tab); });
    });
    document.querySelectorAll('#palet button[data-tambah]').forEach(function (b) {
      b.addEventListener('click', function () {
        CL.kanvas.tambah(b.dataset.tambah);
        CL.properti.render();
      });
    });
    $('btUndo').addEventListener('click', A.undo);
    $('btRedo').addEventListener('click', A.redo);
    $('btZoomIn').addEventListener('click', function () { CL.kanvas.zoomFaktor(1.25); });
    $('btZoomOut').addEventListener('click', function () { CL.kanvas.zoomFaktor(1 / 1.25); });
    $('btFit').addEventListener('click', function () { CL.kanvas.fit(); });
    $('cbGrid').addEventListener('change', function () { S.grid = this.checked; CL.kanvas.render(); });
    $('cbSnap').addEventListener('change', function () { S.snap = this.checked; });
    $('btPratinjau').addEventListener('click', A.modalPratinjau);
    $('btTspl').addEventListener('click', function () {
      var baris = [];
      try { baris = CL.cetak.barisData(); } catch (e) { baris = []; }
      CL.cetak.siapkanGambar(S.tpl).then(function () {
        var r = CL.tspl.genContoh(S.tpl, baris.length ? baris[0] : null);
        A.modalTspl(r.teks + (baris.length > 1 ? '\r\n(… ' + (baris.length - 1) + ' baris lain menyusul saat cetak)' : ''));
      });
    });
    $('btSimpan').addEventListener('click', function () { A.simpanSegera(); A.toast('Tersimpan', 'ok'); });
    // alat posisi ke label + kunci elemen (tab Desain)
    document.querySelectorAll('#barAlih button[data-align]').forEach(function (b) {
      b.addEventListener('click', function () { CL.kanvas.aturPosisi(b.dataset.align, b.dataset.nama); });
    });
    document.querySelectorAll('#barAlih button[data-sebar]').forEach(function (b) {
      b.addEventListener('click', function () { CL.kanvas.sebar(b.dataset.sebar); });
    });
    $('btKunci').addEventListener('click', function () { CL.kanvas.toggleKunci(); });

    $('btModalTutup').addEventListener('click', A.tutupModal);
    $('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') A.tutupModal(); });

    // data page
    $('fileData').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (!f) return;
      var nama = f.name.toLowerCase();
      if (nama.endsWith('.csv') || nama.endsWith('.txt')) {
        f.text().then(function (t) { muatTabel(CL.data.parseCSV(t), f.name); })
          .catch(function (e) { A.toast('Gagal baca: ' + e.message, 'err'); });
      } else {
        var rd = new FileReader();
        rd.onload = function () {
          try {
            var sheets = CL.data.bacaXLSX(rd.result);
            var n = Object.keys(sheets);
            if (!n.length) { A.toast('File tidak berisi sheet', 'err'); return; }
            if (n.length === 1) { $('pilihSheetWrap').style.display = 'none'; muatTabel(sheets[n[0]], f.name); }
            else isiPilihSheet(sheets, f.name);
          } catch (e) { A.toast('Gagal baca Excel: ' + e.message, 'err'); }
        };
        rd.readAsArrayBuffer(f);
      }
    });
    $('btTaData').addEventListener('click', function () {
      var t = $('taData').value;
      if (!t.trim()) return;
      muatTabel(CL.data.parseCSV(t), 'tempel manual');
    });
    $('pilihSheet').addEventListener('change', function () {
      if (!S.sheets) return;
      var n = this.value;
      muatTabel(S.sheets[n], 'sheet › ' + n);
    });
    $('btPilihSemua').addEventListener('click', function () {
      if (!S.data) return;
      S.data.rows.forEach(function (r, i) { S.pilih[String(i)] = true; });
      renderData(); renderCetak();
      segarkanSemua();
    });
    $('btPilihNihil').addEventListener('click', function () {
      if (!S.data) return;
      S.pilih = {};
      renderData(); renderCetak();
      segarkanSemua();
    });
    $('cariData').addEventListener('input', function () {
      S.cari = this.value || '';
      S.dataScroll = 0;
      S.pratinjauIdx = 0;
      renderData();
      segarkanSemua();   // pvBar + kanvas + properti ikut mengikuti filter
    });
    $('btPilihCari').addEventListener('click', function () {
      if (!S.data) return;
      var q = (S.cari || '').trim().toLowerCase();
      if (!q) { A.toast('Isi kolom Cari dulu', 'err'); return; }
      var n = 0;
      S.data.rows.forEach(function (r, i) { if (barisAda(i, q)) { S.pilih[String(i)] = true; n++; } });
      renderData(); renderCetak();
      segarkanSemua();
      A.toast(n + ' baris dipilih dari pencarian', 'ok');
    });
    $('btPvPrev').addEventListener('click', function () { pvPindah(-1); });
    $('btPvNext').addEventListener('click', function () { pvPindah(1); });
    $('kopiDefault').addEventListener('change', function () { renderCetak(); renderData(); });

    // cetak page
    $('btUnduhPrn').addEventListener('click', CL.cetak.unduhPrn);
    $('btSalinTspl').addEventListener('click', CL.cetak.salinTspl);
    $('btSimulator').addEventListener('click', function () { A.modalSimulator(); });
    $('btTesPrn').addEventListener('click', CL.cetak.unduhTes);
    $('btCetakDialog').addEventListener('click', CL.cetak.cetakDialog);
    ['modeBaris', 'serialMulai', 'serialLangkah', 'pakaiTanggal'].forEach(function (id) {
      $(id).addEventListener('change', function () { renderCetak(); });
    });

    // ---------- alat posisi & kunci (Desain) ----------
  // cetak langsung (M2)
    $('btBridgeStatus').addEventListener('click', function () { CL.cetak.cekBridge(); });
    $('btTesCetak').addEventListener('click', function () { CL.cetak.cetakLive(false); });
    $('btCetakSemua').addEventListener('click', function () { CL.cetak.cetakLive(true); });
    $('btStopCetak').addEventListener('click', function () { CL.cetak.hentikan(); });
    $('jalurCetak').addEventListener('change', function () { updateOpsiJalur(); CL.cetak.simpanJalur(); });
    ['printerNama', 'tcpHost', 'tcpPort'].forEach(function (id) {
      if ($(id)) $(id).addEventListener('change', function () { CL.cetak.simpanJalur(); });
    });
    $('btSimpanBasis').addEventListener('click', function () {
      var v = ($('bridgeBasis').value || '').trim() || 'http://127.0.0.1:8790';
      try { localStorage.setItem('cetaklabel.bridge.v1', v); } catch (e) { }
      CL.app.toast('Alamat jembatan disimpan', 'ok');
      CL.cetak.cekBridge();
    });

    // template page
    $('btTplBaru').addEventListener('click', function () {
      var id = $('presetBaru').value;
      var preset = CL.model.PRESETS.find(function (p) { return p.id === id; }) || CL.model.PRESETS[0];
      var t = preset.buat();
      S.tpl = t; S.pilihId = null; S.pilihIds = []; S.undo = []; S.redo = [];
      A.simpanSegera(); renderSemua(); pindahTab('desain'); CL.kanvas.fit();
      A.toast('Template baru dibuat', 'ok');
    });
    $('btImporTpl').addEventListener('click', function () { $('fileTpl').click(); });
    $('fileTpl').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var t = CL.model.dariJSON(rd.result);
          t.id = t.id || CL.model.uid('tpl');
          var list = A.daftarTpl();
          if (list.some(function (x) { return x.id === t.id; })) t.id = CL.model.uid('tpl');
          t.name = t.name + ' (impor)';
          list.push(t); simpanDaftar(list);
          renderTemplate(); A.toast('Template diimpor: ' + t.name, 'ok');
        } catch (e) { A.toast('File tidak valid: ' + e.message, 'err'); }
      };
      rd.readAsText(f);
    });
    $('btEksporSemua').addEventListener('click', function () {
      var b = new Blob([JSON.stringify({ aplikasi: 'cetaklabel', v: 1, template: A.daftarTpl() }, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'cetaklabel_semua_template.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    });

    // keyboard
    document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      var diInput = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === 'Escape') { A.tutupModal(); return; }
      if (diInput) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); A.undo(); return; }
        if ((e.key === 'z' && e.shiftKey) || e.key === 'y') { e.preventDefault(); A.redo(); return; }
        if (e.key === 'd') { e.preventDefault(); CL.kanvas.duplikatTerpilih(); CL.properti.render(); return; }
        if (e.key === 's') { e.preventDefault(); A.simpanSegera(); A.toast('Tersimpan', 'ok'); return; }
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') { CL.kanvas.hapusTerpilih(); CL.properti.render(); return; }
      if (e.key === 'PageUp') { e.preventDefault(); pvPindah(-1); return; }
      if (e.key === 'PageDown') { e.preventDefault(); pvPindah(1); return; }
      var d = e.shiftKey ? 0.1 : 0.5;
      if (e.key === 'ArrowLeft') { e.preventDefault(); CL.kanvas.nudge(-d, 0); }
      if (e.key === 'ArrowRight') { e.preventDefault(); CL.kanvas.nudge(d, 0); }
      if (e.key === 'ArrowUp') { e.preventDefault(); CL.kanvas.nudge(0, -d); }
      if (e.key === 'ArrowDown') { e.preventDefault(); CL.kanvas.nudge(0, d); }
    });

    window.addEventListener('resize', function () {
      if ($('page-desain').classList.contains('aktif')) CL.kanvas.fit();
    });
  }

  // ---------- init ----------
  function init() {
    var list = A.daftarTpl();
    var aktifId = bacaLokal(KUNCI_AKTIF, null);
    var found = null;
    list.forEach(function (t) { if (!found && t.id === aktifId) found = t; });
    if (!found && list.length) found = list[0];
    var baru = false;
    if (found) {
      try { S.tpl = CL.model.migrasi(CL.model.salin(found)); } catch (e) { S.tpl = null; }
    }
    if (!S.tpl) { S.tpl = CL.model.templateBaru(); baru = true; }

    pasangEvent();
    CL.kanvas.init(S, {
      mulaiUbah: A.pushUndo,
      selesaiUbah: function () { A.simpanDebounce(); renderCetak(); },
      pilihBerubah: function () { CL.properti.render(); updateTombolKunci(); }
    });
    CL.properti.init({
      mulaiUbah: A.pushUndo,
      selesaiUbah: function () { A.simpanDebounce(); renderCetak(); }
    });

    renderPresetSelect();
    renderSemua();
    try { $('bridgeBasis').value = localStorage.getItem('cetaklabel.bridge.v1') || 'http://127.0.0.1:8790'; } catch (e) { }
    try { CL.cetak.pulihkanJalur(); } catch (e) { }
    updateOpsiJalur();
    pindahTab('desain');
    CL.kanvas.fit(); // langsung, jangan tunggu rAF (rAF bisa beku di tab background)
    requestAnimationFrame(function () {
      CL.kanvas.fit();
      if (baru) A.simpanSegera();
    });
    A.logCetak('CetakLabel siap · template: ' + S.tpl.name + ' (' + S.tpl.label.wmm + '×' + S.tpl.label.hmm + ' mm)');
  }

  // error tidak boleh mati diam-diam: tampilkan ke UI (maks 5 toast per sesi)
  window.addEventListener('error', (function () {
    var n = 0;
    return function (ev) {
      if (n++ > 4) return;
      try { A.toast('Error: ' + (ev.message || 'tidak diketahui'), 'err'); } catch (e) { }
    };
  })());

  function initAman() {
    try { init(); } catch (e) {
      try { A.toast('Gagal init: ' + e.message, 'err'); } catch (e2) { }
      if (window.console && console.error) console.error(e);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initAman);
  else initAman();

})(typeof window !== 'undefined' ? window : this);
