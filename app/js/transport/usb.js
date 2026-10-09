/* transport/usb.js — WebUSB: kirim TSPL mentah langsung ke printer (Chrome/Edge).
   ⚠️ Di Windows sering diblok driver vendor (USBPRINT) — pakai jembatan lokal (bridge.py). */
(function (root) {
  'use strict';
  var CL = root.CL = root.CL || {};
  CL.transport = CL.transport || {};
  var U = CL.transport.usb = {};

  var dev = null, ep = null;
  U.info = null;

  U.supported = function () { return !!(root.navigator && root.navigator.usb); };

  U.hubungkan = async function () {
    if (!U.supported()) throw new Error('WebUSB tidak tersedia di browser ini — pakai Chrome/Edge desktop');
    dev = await navigator.usb.requestDevice({ filters: [{ classCode: 7 }] }); // class 7 = Printer
    await dev.open();
    if (dev.configuration === null) await dev.selectConfiguration(1);
    var iface = dev.configuration.interfaces.find(function (i) { return i.alternate && i.alternate.interfaceClass === 7; });
    if (!iface) throw new Error('Interface class Printer (7) tidak ditemukan');
    await dev.claimInterface(iface.interfaceNumber);
    var outs = iface.alternate.endpoints.filter(function (e) { return e.direction === 'out'; });
    ep = outs.find(function (e) { return e.type === 'bulk'; }) || outs[0];
    if (!ep) throw new Error('Endpoint OUT tidak ditemukan');
    U.info = { vendorId: dev.vendorId, productId: dev.productId, productName: dev.productName || '' };
    return U.info;
  };

  // Chunked write (printer punya buffer kecil) + cek pembatalan.
  U.kirim = async function (bytes, progres) {
    if (!dev || !ep) await U.hubungkan();
    var CH = 16384, i = 0;
    while (i < bytes.length) {
      if (CL.cetak && CL.cetak.stopDiminta && CL.cetak.stopDiminta()) throw new Error('dibatalkan user');
      var potong = bytes.subarray(i, Math.min(i + CH, bytes.length));
      var res = await dev.transferOut(ep.endpointNumber, potong);
      if (res.status !== 'ok') throw new Error('transferOut gagal: ' + res.status);
      i += potong.length;
      if (progres) progres(Math.round(i / bytes.length * 100), 'WebUSB: ' + i + '/' + bytes.length + ' byte');
    }
    return { backend: 'webusb', byte: bytes.length, info: U.info };
  };

  U.lepas = async function () {
    try { if (dev) await dev.close(); } catch (e) { }
    dev = null; ep = null; U.info = null;
  };
})(typeof window !== 'undefined' ? window : globalThis);