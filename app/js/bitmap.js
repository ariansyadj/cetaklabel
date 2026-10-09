/* bitmap.js — gambar -> bitmap 1-bit -> hex TSPL BITMAP. UMD.
   PENTING (TSPL): di perintah BITMAP, bit bernilai 0 = HITAM (kebalikan intuisi).
   Modul ini menyimpan pixels sebagai bits 1=hitam, dan meng-invert saat packing ke hex. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else { root.CL = root.CL || {}; root.CL.bitmap = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // RGBA (Uint8ClampedArray) -> grayscale, komposit di atas latar putih (alpha diabaikan ke putih).
  function grayDariRGBA(rgba, w, h) {
    var g = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var a = rgba[i * 4 + 3] / 255;
      var r = rgba[i * 4] * a + 255 * (1 - a);
      var gg = rgba[i * 4 + 1] * a + 255 * (1 - a);
      var b = rgba[i * 4 + 2] * a + 255 * (1 - a);
      g[i] = Math.round(0.299 * r + 0.587 * gg + 0.114 * b);
    }
    return g;
  }

  // bits[i] = 1 berarti HITAM. invert=true membalik.
  function ambang(gray, w, h, level, invert) {
    level = (level === undefined) ? 128 : level;
    var bits = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var hitam = gray[i] < level;
      bits[i] = (hitam !== !!invert) ? 1 : 0;
    }
    return bits;
  }

  // Floyd–Steinberg dithering (untuk foto).
  function ditherFS(gray, w, h, level, invert) {
    level = (level === undefined) ? 128 : level;
    var buf = new Float32Array(gray); // salinan kerja
    var bits = new Uint8Array(w * h);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = y * w + x;
        var old = buf[i];
        var hitam = old < level;
        bits[i] = (hitam !== !!invert) ? 1 : 0;
        var baru = hitam ? 0 : 255;
        var err = old - baru;
        if (x + 1 < w) buf[i + 1] += err * 7 / 16;
        if (y + 1 < h) {
          if (x > 0) buf[i + w - 1] += err * 3 / 16;
          buf[i + w] += err * 5 / 16;
          if (x + 1 < w) buf[i + w + 1] += err * 1 / 16;
        }
      }
    }
    return bits;
  }

  // bits (1=hitam) -> hex TSPL: tiap byte 8 px horizontal, MSB kiri; bit 0 = hitam; padding baris = 1 (putih).
  function bitsKeHex(bits, w, h) {
    var wb = Math.ceil(w / 8);
    var out = new Array(wb * h);
    var k = 0;
    for (var y = 0; y < h; y++) {
      for (var bx = 0; bx < wb; bx++) {
        var byte = 0xFF;
        for (var b = 0; b < 8; b++) {
          var x = bx * 8 + b;
          if (x < w && bits[y * w + x]) byte &= ~(1 << (7 - b)); // hitam -> bit 0
        }
        out[k++] = byte;
      }
    }
    var hex = '';
    for (var i = 0; i < out.length; i++) hex += (out[i] < 16 ? '0' : '') + out[i].toString(16).toUpperCase();
    return { wb: wb, h: h, hex: hex };
  }

  // kebalikan bitsKeHex — untuk verifikasi/test
  function hexKeBits(hex, w, h) {
    var wb = Math.ceil(w / 8);
    var bits = new Uint8Array(w * h);
    var bytes = [];
    for (var i = 0; i + 1 < hex.length; i += 2) bytes.push(parseInt(hex.substr(i, 2), 16));
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var byte = bytes[y * wb + ((x / 8) | 0)] || 0;
        var isWhite = (byte >> (7 - (x % 8))) & 1;
        bits[y * w + x] = isWhite ? 0 : 1;
      }
    }
    return bits;
  }

  /*
    Browser-only: siapkan elemen gambar -> {wb,h,hex} pada ukuran dots yang diminta.
    imgLike = HTMLImageElement/HTMLCanvasElement/ImageBitmap.
    opsi = {threshold, dither, invert}
  */
  function gambarKeBitmap(imgLike, wDots, hDots, opsi) {
    opsi = opsi || {};
    return new Promise(function (resolve) {
      var c = document.createElement('canvas');
      c.width = Math.max(1, wDots | 0); c.height = Math.max(1, hDots | 0);
      var ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(imgLike, 0, 0, c.width, c.height);
      var data = ctx.getImageData(0, 0, c.width, c.height).data;
      var gray = grayDariRGBA(data, c.width, c.height);
      var bits = opsi.dither ? ditherFS(gray, c.width, c.height, opsi.threshold, opsi.invert)
                             : ambang(gray, c.width, c.height, opsi.threshold, opsi.invert);
      var hasil = bitsKeHex(bits, c.width, c.height);
      resolve(hasil);
    });
  }

  // Browser-only: muat dataURL -> HTMLImageElement
  function muatGambar(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Gagal memuat gambar')); };
      img.src = src;
    });
  }

  return {
    grayDariRGBA: grayDariRGBA, ambang: ambang, ditherFS: ditherFS,
    bitsKeHex: bitsKeHex, hexKeBits: hexKeBits,
    gambarKeBitmap: gambarKeBitmap, muatGambar: muatGambar
  };
});
