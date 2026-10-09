# CetakLabel — Aplikasi Web Lokal Cetak Label (TSPL)

Desain label presisi **mm** → impor **Excel/CSV** (mail-merge) → hasil perintah **TSPL**
untuk printer **Blueprint TR110 / TD110** (dan printer label TSPL lain).
Inspirasi alur kerja DLabel; 100% offline, tanpa akun, data tersimpan lokal.

## Status — M0 + M1 selesai & teruji (9 Okt 2026)

| Bagian | Status |
|---|---|
| Desainer (teks, barcode, QR, gambar, garis, kotak, serial, tanggal) | ✅ drag/resize/undo/grid/snap/z-order |
| Roll 3 line 33×19 mm (BP-DTS33193) | ✅ 3 kolom · gap X 3 mm · media 105 mm · 3 data berbeda per baris kertas |
| Import .xlsx/.xls/.csv | ✅ pemetaan kolom otomatis + manual, pilih baris, kopi/baris |
| Output | ✅ unduh `.prn` (TSPL), salin perintah, pratinjau ≈1:1, tes 1 label |
| Validasi | ✅ checksum EAN13/UPC, ITF, Code39, kolom kosong, elemen keluar batas |
| Unit test | ✅ 104 assertion (node) · mutation check dilakukan |
| **Cetak langsung USB/LAN** | ✅ M2 — 5 jalur: unduh .prn · jembatan USB (spooler RAW) · jembatan LAN (TCP 9100) · WebUSB · dialog browser |
| Simulator visual penuh + poles | ✅ M3 — simulator TSPL→gambar (zoom 1×/2×/4×), multi-seleksi + sebar H/V, kartu tes cetak, bundel 1 file |

## M3 — alat tambahan

- **🎞 Simulator** (tab Cetak): mengubah perintah TSPL jadi gambar — lihat hasil cetakan **tanpa printer** (zoom 1×/2×/4×,giriklik).
- **Multi-seleksi**: `shift+klik` untuk pilih banyak, `Ctrl+A` semua, `Escape` lepas; drag salah satu → semuanya ikut. `↔ Sebar H` / `↕ Sebar V` meratakan jarak (minimal 3 elemen).
- **Kartu tes cetak** (Template → preset "Kartu Tes Cetak 60×40"): garis ukur, crosshair, font 0–3, barcode, QR — untuk kalibrasi.

## Cara pakai

1. **Buka** `index.html` di Chrome/Edge (PC disarankan; HP juga bisa untuk desain).
2. **Tab Desain** — tombol kiri menambah elemen; drag di kanvas; panel kanan mengatur properti.
   Di atas kanvas ada bar **◀ Baris x/y ▶** (atau `PageUp`/`PageDown`) untuk menelusuri **baris yang dicentang** di tab Data — kanvas ikut menampilkan SKU/nama/varian baris tersebut.
3. **Tab Data** — impor file Excel/CSV. Cek pemetaan: `sku → SKU`, `nama → Produk`, `varian → Varian` (otomatis; bisa diubah).
   Untuk **checklist produk**: ketik di kolom **Cari** → **☑ Pilih hasil pencarian** (hanya baris yang cocok yang tercentang), lalu centang/batalkan satu per satu. Tabel menangani **ribuan baris** (virtual scroll — hanya ±70 baris yang dirender), lengkap dengan nomor baris & kolom **kopi**.
4. **Tab Cetak** — cek ringkasan (jumlah label & baris kertas) → **Unduh .prn**.
5. **Kirim .prn ke printer** — jalur resmi (M2) menyusul; sementara lihat `PANDUAN-PRINT.md`.
6. **Tab Pengaturan** — ukuran label, kolom roll, gap, density/speed, offset, codepage.
7. **Tab Template** — kelola/ekspor/impor template (JSON).

## Struktur

```
index.html · style.css
js/units.js      mm↔dots (203 dpi = 8 dot/mm persis) + tabel font TSPL
js/nilai.js      resolusi nilai: bind kolom, serial, tanggal, prefix/suffix
js/model.js      skema template, factory elemen, validasi, migrasi versi
js/tspl.js       GENERATOR TSPL (satu-satunya tempat emit perintah)
js/bitmap.js     gambar → 1-bit → hex BITMAP (bit 0 = hitam!)
js/data.js       parser CSV + pembaca XLSX
js/gambar.js     render visual elemen (canvas pada grid dot)
js/kanvas.js     desainer: drag/resize/snap/z-order
js/properti.js   panel properti + validasi live
js/cetak.js      batch: baris → job TSPL → .prn / dialog
js/app.js        kontroler: tab, storage, undo, modal
lib/             SheetJS · JsBarcode · qrcode-generator (offline, vendored)
tests/           unit test node (jalankan: sh tests/jalan-semua.sh)
```

## Catatan penting

- **Jangan pernah mengubah `js/tspl.js` tanpa menjalankan test** — ada golden test string TSPL.
- Angka DPI: 203 dpi = **8 dot/mm** (nominal 203,2) — jangan pakai `dpi/25.4` mentah.
- Build `app/` ini sudah diuji penuh di browser (9 Okt 2026). Kalau mengubah `js/`, uji ulang dengan **folder salinan baru** untuk hindari cache `minis://` yang bisa menahan versi lama.
- Font di pratinjau ≈ aproksimasi (font printer = bitmap titik tetap). Selalu verifikasi lewat tes cetak fisik.

## Membuat bundel 1 file

```sh
cd app && python3 bundle.py        # -> CetakLabel-satu-file.html (sekitar 1,2 MB)
```

Semua CSS/JS/lib di-inline → bisa dibuka langsung dari `file://`, dikirim ke HP/komputer lain tanpa perlu folder.
