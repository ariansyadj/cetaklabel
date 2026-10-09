/* data.js — parser CSV + helper data (pure) + pembaca file XLSX (browser). UMD (bagian pure bisa di-test node). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else { root.CL = root.CL || {}; root.CL.data = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function deteksiDelim(baris) {
    var kandidat = [';', ',', '\t'], terbaik = ',', skor = -1;
    kandidat.forEach(function (d) {
      var n = String(baris).split(d).length - 1;
      if (n > skor) { skor = n; terbaik = d; }
    });
    return terbaik;
  }

  function pecahBaris(b, d) {
    var out = [], kini = '', dalamKutip = false;
    for (var i = 0; i < b.length; i++) {
      var c = b[i];
      if (dalamKutip) {
        if (c === '"') {
          if (b[i + 1] === '"') { kini += '"'; i++; }
          else dalamKutip = false;
        } else kini += c;
      } else {
        if (c === '"') dalamKutip = true;
        else if (c === d) { out.push(kini); kini = ''; }
        else kini += c;
      }
    }
    out.push(kini);
    return out;
  }

  // -> {header:[], rows:[[..]]} — buang BOM, baris kosong; delimiter auto (; , tab)
  function parseCSV(teks, delim) {
    teks = String(teks).replace(/^\uFEFF/, '');
    var baris = teks.split(/\r\n|\n|\r/);
    while (baris.length && baris[0].trim() === '') baris.shift();
    while (baris.length && baris[baris.length - 1].trim() === '') baris.pop();
    if (!baris.length) return { header: [], rows: [] };
    var d = delim || deteksiDelim(baris[0]);
    var hasil = [];
    baris.forEach(function (b) { hasil.push(pecahBaris(b, d)); });
    hasil = hasil.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
    var header = (hasil.shift() || []).map(function (h, i) {
      h = String(h).trim();
      return h === '' ? ('kolom' + (i + 1)) : h;
    });
    return { header: header, rows: hasil };
  }

  // header + rows[][] -> rows[] objek (header dedup: name, name_2, …)
  function keObjek(header, rows) {
    var dipakai = {};
    var head = header.map(function (h) {
      var dasar = String(h);
      var i = 2, nama = dasar;
      while (dipakai[nama]) { nama = dasar + '_' + i; i++; }
      dipakai[nama] = true;
      return nama;
    });
    return rows.map(function (r) {
      var o = {};
      head.forEach(function (h, i) { o[h] = (r[i] === undefined || r[i] === null) ? '' : r[i]; });
      return o;
    });
  }

  // tabel -> data({header, rows:[objek]})
  function dariTabel(tabel) {
    return { header: tabel.header || [], rows: keObjek(tabel.header || [], tabel.rows || []) };
  }

  function normal(s) { return String(s).toLowerCase().replace(/[\s_\-]+/g, ''); }

  // cocokkan kunci logis -> nama kolom header (persis dulu, lalu mengandung)
  function autoCocok(kunci, header) {
    var nk = normal(kunci);
    for (var i = 0; i < header.length; i++) if (normal(header[i]) === nk) return header[i];
    for (var j = 0; j < header.length; j++) {
      var nh = normal(header[j]);
      if (nh && (nh.indexOf(nk) !== -1 || nk.indexOf(nh) !== -1)) return header[j];
    }
    return '';
  }

  // Browser: baca ArrayBuffer xlsx/xls -> { sheet: {header, rows} }
  function bacaXLSX(ab) {
    var wb = XLSX.read(new Uint8Array(ab), { type: 'array', cellDates: true });
    var out = {};
    wb.SheetNames.forEach(function (n) {
      var arr = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' });
      arr = arr.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
      var header = (arr.shift() || []).map(function (h, i) { h = String(h).trim(); return h === '' ? ('kolom' + (i + 1)) : h; });
      out[n] = { header: header, rows: arr };
    });
    return out;
  }

  return {
    deteksiDelim: deteksiDelim, pecahBaris: pecahBaris, parseCSV: parseCSV,
    keObjek: keObjek, dariTabel: dariTabel, autoCocok: autoCocok, bacaXLSX: bacaXLSX, normal: normal
  };
});
