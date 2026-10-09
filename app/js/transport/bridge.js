/* transport/bridge.js — klien untuk jembatan cetak lokal (bridge.py).
   Fungsi murni (b64, cekPaket) bisa diuji tanpa jaringan — lihat tests/transport.test.js. */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  CL.transport = CL.transport || {};
  var B = CL.transport.bridge = {};

  B.DASAR = 'http://127.0.0.1:8790';

  B.teksKeBytes = function (teks) { return new TextEncoder().encode(String(teks)); };
  B.teksKeUint8 = function (teks) { return B.teksKeBytes(teks); };

  // String -> base64 (UTF-8 aman). TSPL bisa mengandung karakter non-ASCII.
  B.b64 = function (teks) {
    var bytes = B.teksKeBytes(teks);
    var bin = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(bin);
  };

  // Validasi paket sebelum dikirim (murah, pesan dalam Bahasa Indonesia).
  B.cekPaket = function (paket) {
    var e = [];
    var p = paket || {};
    if (['spool', 'tcp', 'file', 'gambar'].indexOf(p.mode) === -1) e.push('mode tidak dikenal');
    if (p.mode === 'tcp' && !(p.host || '').trim()) e.push('IP printer kosong');
    if ((p.mode === 'spool' || p.mode === 'gambar') && !(p.printer || '').trim()) e.push('nama printer kosong');
    if (!p.data_b64) e.push('data_b64 kosong');
    return e;
  };

  B.status = function (dasar, timeoutMs) {
    var dasar_ = (dasar || B.DASAR).replace(/\/$/, '');
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 2500);
    return fetch(dasar_ + '/status', { signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .finally(function () { clearTimeout(t); });
  };

  B.cetak = function (dasar, paket, opsi) {
    var dasar_ = (dasar || B.DASAR).replace(/\/$/, '');
    opsi = opsi || {};
    var salah = B.cekPaket(paket);
    if (salah.length) return Promise.reject(new Error(salah.join(' · ')));
    return fetch(dasar_ + '/print', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(paket),
      signal: opsi.signal
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || j.ok === false) throw new Error(j.error || ('HTTP ' + r.status));
        return j;
      });
    });
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = B; // bisa diuji di node
})(typeof window !== 'undefined' ? window : globalThis);