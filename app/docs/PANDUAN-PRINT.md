# PANDUAN PRINT — CetakLabel × Blueprint TR110/TD110 (M2: cetak langsung)

## Fakta printer & media

| Item | Nilai |
|---|---|
| Printer utama | **BP-TR110** — USB + Serial + **LAN** · TSPL-compatible |
| Printer cadangan | BP-TD110D (USB+BT) / BP-TD110 (USB) — 203 dpi |
| Resolusi | 203 dpi = **8 dot/mm** |
| Roll label | **BP-DTS33193**: 33×19 mm, **3 line**, **gap 3 mm**, 5000 pcs, core 1" |
| Lebar media 3 line | 3×33 + 2×3 = **105 mm** (maks print 104 mm — margin tepi wajar) |
| Density / Speed awal | 8 / 3 |

---

## Menambah 5 jalur ke CetakLabel

Tab **Cetak** → kartu **Cetak Langsung** → pilih **Jalur**, lalu **🧪 Tes cetak 1 label** dulu.

### 1. Unduh `.prn` (default, paling aman)
Hasil `.prn` dikirim ke printer dengan tool apa pun. Bridge (opsi 2/3) adalah cara paling rapi.

### 2. Jembatan — printer USB (Windows, driver RAW)
1. Di PC: `python3 bridge/bridge.py` (butuh Python 3; Windows juga `pip install pywin32`).
2. Di aplikasi: Alamat jembatan `http://127.0.0.1:8790` → **🔌 Cek jembatan** → pilih nama printer → Jalur = **Jembatan USB** → **Cetak**.
3. App mengirim byte TSPL mentah lewat driver printer (datatype RAW) — sama seperti tool vendor.

### 3. Jembatan — printer LAN (TCP 9100) ⭐ untuk TR110
1. PC & printer satu jaringan. Cari IP printer (mis. dari halaman web printer / router / DHCP).
2. Jalankan `python3 bridge/bridge.py` di PC (atau di iPad via iSH jika printer terjangkau dari sana).
3. Jalur = **Jembatan LAN** → isi IP printer, port 9100 → **Cetak**.

### 4. WebUSB (Chrome/Edge desktop)
Pilih printer langsung dari browser, tanpa helper.
⚠️ Di Windows sering diblok driver vendor (USBPRINT) → **pakai jalur 2 saja**; jangan ganti driver ke WinUSB (Zadig) kecuali siap kehilangan driver vendor.

### 5. Dialog cetak browser (uji skala)
Render 1:1 ke PNG → dialog cetak browser. **Skala 100%, margin None**, printer benar.

---

## Kalau dari iPad / iPhone

- **Desain boleh di mana saja** (browser/Chrome), data tersimpan lokal per device.
- **Cetak dari iPad (LAN):** jalankan `python3 bridge/bridge.py` **di iPad (iSH)** → buka app dari browser → isi alamat jembatan `http://127.0.0.1:8790` → jalur **Jembatan LAN**. iSH tak bisa USB/BT.
- **Cetak dari iPad (PC di jaringan):** jalankan bridge di PC dengan `python3 bridge/bridge.py --host 0.0.0.0 --allow-remote`, lalu di iPad isi alamat `http://<IP-PC>:8790`.

---

## Kalibrasi cepat (sekali per roll)

1. Tekan **FEED** printer (kalibrasi sensor gap otomatis).
2. Cetak **tes 1 label**.
3. Periksa:
   - **Bergeser naik/turun** → `Offset feed (mm)` di Pengaturan (mulai ±0,5).
   - **Pudar / barcode putus** → naikkan `Density` (8→10→12).
   - **Barcode tak terbaca** → naikkan tinggi barcode atau `narrow` (1→2 bila ruang cukup).
   - **Kolom 2/3 tak sejajar** → samakan `Gap X` dengan roll (3 mm) + `Margin kiri x0`.
4. Scan QR + barcode hasil cetak dengan HP — wajib berhasil sebelum batch besar.

## Troubleshooting jembatan

| Gejala | Penyebab & solusi |
|---|---|
| 🔴 "tidak ada jembatan" | bridge.py tidak jalan / alamat salah / port kena firewall |
| "nama printer kosong" | tekan **🔌 Cek jembatan** → pilih dari daftar; atau isi manual nama persis seperti di Printer Windows |
| `pywin32 belum ada` | `pip install pywin32` di PC (Windows saja) |
| TCP timeout | IP printer salah / printer mati / port bukan 9100 / beda jaringan |
| `spooler TIDAK aktif` | Windows tanpa pywin32, atau Linux tanpa `cups-client` — pakai jalur lain |
| Chrome "PNA" / CORS | app dibuka lewat `file://`/origin aneh — jalankan bridge dengan `--allow-remote` + `--host 0.0.0.0` |

## Jebakan yang sudah diketahui

- ⚠️ **BITMAP TSPL: bit 0 = hitam** (kebalikan ZPL). Di aplikasi sudah ditangani + ada tombol `Invert` untuk gambar.
- ⚠️ `SIZE` = lebar media penuh (105 mm), bukan 33 mm — posisi kolom dihitung dari kiri media.
- ⚠️ Tulis TSPL ke printer **TSPL** — jangan ZPL/EPL kecuali mode emulasi diaktifkan di printer.
- Kalau hasil aneh setelah ganti roll: cek `GAP` (3 mm) di Pengaturan + kalibrasi FEED ulang.

## Uji otomatis jembatan

```sh
python3 bridge/bridge.py --selftest
```
Menguji: daftar printer, mode `file` (byte utuh), mode `tcp` ke printer palsu lokal (byte identik), dan error rapi saat port tertutup.