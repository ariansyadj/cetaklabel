# 6-Cetak-Label — Proyek "CetakLabel"

Aplikasi web lokal (offline) untuk **desain + cetak label thermal**: QR + barcode + teks + gambar,
import Excel/CSV (mail-merge), printer **Blueprint TR110/TD110** (TSPL).

## Status (9 Okt 2026)

- [x] Riset (DLabel, Blueprint TR110/TD110D, protokol TSPL, prior art)
- [x] Prompt build lengkap → `PROMPT-CETAK-LABEL.md`
- [x] **M0 + M1 selesai & teruji** → aplikasi di folder **`app/`**
  - Desainer lengkap (8 tipe elemen, drag/resize/undo/grid/snap/z-order/validasi live)
  - **Pratinjau data di Desain**: bar `◀ Baris x/y ▶` (PageUp/PageDown) menelusuri baris tercentang — kanvas ikut ganti data
  - Roll **3 line 33×19 mm** siap (kolom 3 · gap X 3 mm · media 105 mm)
  - Import .xlsx/.xls/.csv + pemetaan kolom otomatis (SKU→sku, Produk→nama, Varian→varian)
  - Output: **unduh .prn (TSPL)**, salin perintah, pratinjau, tes cetak via driver
  - Unit test: **104 assertion lulus** (`sh app/tests/jalan-semua.sh`) + mutation check
  - Contoh hasil nyata: `contoh-batch-4-bar.prn` (4 label · 2 baris kertas, verified)
- [ ] **M2** — cetak langsung: jembatan lokal (Windows spooler RAW / LAN TCP:9100) + WebUSB
- [ ] **M3** — simulator visual, poles, bundel 1 file
- [x] **M3 selesai** → 🎞 simulator TSPL→gambar · multi-seleksi + sebar H/V · 🔒 kunci elemen · kartu tes cetak 60×40 · `bundle.py` (satu file HTML)
- [x] **GitHub** — repo private `github.com/ariansyadj/cetaklabel` · branch `main` · app di `app/`

## Cara buka

**PC Windows (disarankan):** salin folder `app/` ke PC → buka `index.html` di **Chrome**.
**Di iPad/iPhone (desain tanpa cetak langsung):** buka via Minis (minta Minis: "buka app CetakLabel").
Baca `app/docs/README.md` (panduan pakai) dan `app/docs/PANDUAN-PRINT.md` (kalibrasi & kirim ke printer).

## Fakta kunci

- **BP-TR110**: USB+Serial+LAN, thermal transfer+direct, TSPL-compatible ⭐ · **BP-TD110D**: USB+BT, 203 dpi
- Roll **BP-DTS33193**: 33×19 mm × 3 line, gap 3 mm, media total 105 mm
- 203 dpi = **8 dot/mm** persis · jawaban pertanyaan §17: TR110 (TD juga ok) · PC Windows + iPad · 33×19×3L · QR+Barcode+Text
- Jalur cetak andal (M2): jembatan lokal `bridge.py` (Windows spooler RAW / LAN TCP:9100 / CUPS)
