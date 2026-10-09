# PANDUAN PRINT — CetakLabel × Blueprint TR110/TD110

## Fakta printer & media

| Item | Nilai |
|---|---|
| Printer utama | **BP-TR110** — USB + Serial + LAN · TSPL-compatible |
| Printer cadangan | BP-TD110D (USB+BT) / BP-TD110 (USB) — 203 dpi |
| Resolusi | 203 dpi = **8 dot/mm** |
| Roll label | **BP-DTS33193**: 33×19 mm, **3 line**, **gap 3 mm**, 5000 pcs, core 1" |
| Lebar media 3 line | 3×33 + 2×3 = **105 mm** (maks print 104 mm — margin tepi wajar) |
| Density awal | 8 (naikkan bila pudar, turunkan bila barcode "melebar") |
| Speed awal | 3 |

## Cara mencetak (urutan implementasi)

### 1. Sekarang (M1) — via file `.prn`
1. Tab **Cetak** → *Unduh .prn* → file berisi perintah TSPL murni.
2. Kirim ke printer (pilih salah satu):
   - Tool vendor Blueprint / utility label yang mendukung mode RAW/TPL;
   - Windows: aplikasi kecil "raw print" ke nama printer driver (datatype RAW);
   - LAN: kirim byte ke `192.168.x.x:9100` (mis. `nc` / PowerShell `TcpClient`).

### 2. Menyusul (M2) — langsung dari aplikasi
- **Jembatan lokal** (`bridge/bridge.py`): Windows spooler RAW / LAN TCP:9100 / CUPS — jalur paling andal.
- **WebUSB** (Chrome) — perlu penyesuaian driver di Windows (lihat catatan bawah).
- Tombol **Cetak 1 label via driver** (sudah ada) — dialog browser, skala 100%, margin None.

## Kalibrasi cepat (lakukan sekali per roll)

1. Pasang roll, tekan tombol **FEED** printer (kalibrasi sensor gap otomatis).
2. Cetak **tes 1 label** dari CetakLabel.
3. Periksa:
   - **Label bergeser naik/turun** → ubah `Offset feed (mm)` di Pengaturan (mulai ±0,5).
   - **Kontras pudar / baris barcode putus** → naikkan `Density` (8→10→12).
   - **Barcode tidak terbaca** → naikkan tinggi barcode atau `narrow` 1→2 (bila ruang cukup).
   - **Kolom 2/3 tidak sejajar** → samakan `Gap X` dengan roll (3 mm) & `Margin kiri x0`.
4. Scan QR + barcode hasil cetak dengan HP — wajib berhasil sebelum cetak batch besar.

## Jebakan yang sudah diketahui

- ⚠️ **BITMAP TSPL: bit 0 = hitam** (kebalikan ZPL). Di aplikasi sudah ditangani + ada tombol `Invert` untuk gambar.
- ⚠️ **WebUSB di Windows** sering diblok driver vendor → gunakan jembatan lokal (M2) daripada memaksa.
- ⚠️ Aplikasi ini ditulis untuk TSPL — jangan kirim perintah ZPL/EPL ke TR110 kecuali mode emulasi diaktifkan di printer.
- ⚠️ `SIZE` = lebar media penuh (105 mm), bukan 33 mm — posisi kolom dihitung dari kiri media.
- Kalau hasil aneh setelah ganti roll: cek `GAP` (3 mm) di Pengaturan + kalibrasi FEED ulang.

## Lebar & isi label (desain bawaan)

- Baris 1: **nama produk** (font TSPL "1" ≈ 2,5 mm) — `bind: nama`
- Baris 2: **varian/grade** (font "0" ≈ 1,5 mm) — `bind: varian`
- Kiri bawah: **barcode CODE128** SKU (narrow 1) + angka — `bind: sku`
- Kanan: **QR** SKU (ECC M, cell 2 ≈ 5,25 mm) — `bind: sku`
- (Opsional) nomor seri / tanggal — tarik dari palet kiri.
