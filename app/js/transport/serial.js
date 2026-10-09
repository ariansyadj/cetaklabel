/* transport/serial.js — Web Serial: printer dengan port serial/com (mis. BP-TR110 port Serial).
   Hanya Chrome/Edge desktop. Baud default 9600 (bisa diubah). */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  CL.transport = CL.transport || {};
  var S = CL.transport.serial = {};

  var port = null;

  S.supported = function () { return !!(root.navigator && root.navigator.serial); };

  S.hubungkan = async function (baud) {
    if (!S.supported()) throw new Error('Web Serial tidak tersedia — pakai Chrome/Edge desktop');
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: baud || 9600, dataBits: 8, stopBits: 1, parity: 'none' });
    S.info = { baud: baud || 9600 };
    return S.info;
  };

  S.kirim = async function (bytes, progres) {
    if (!port) throw new Error('port serial belum dihubungkan');
    var writer = port.writable.getWriter();
    try {
      await writer.write(bytes);
    } finally {
      try { writer.releaseLock(); } catch (e) { }
    }
    if (progres) progres(100, 'Serial: ' + bytes.length + ' byte terkirim');
    return { backend: 'webserial', byte: bytes.length, info: S.info };
  };

  S.lepas = async function () {
    try { if (port) await port.close(); } catch (e) { }
    port = null;
  };
})(typeof window !== 'undefined' ? window : globalThis);