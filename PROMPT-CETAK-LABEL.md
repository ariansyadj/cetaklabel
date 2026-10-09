# PROMPT — Bangun Aplikasi Web Lokal "CetakLabel" (TSPL · Blueprint TR/TD)

> **Cara pakai:** kirim SELURUH isi dokumen ini ke AI agent pembangun (Minis/Claude/GPT/Codex) sebagai brief tunggal. Dokumen ini self-contained — semua hasil riset sudah di dalam. Jangan mulai coding sebelum membaca §17 (pertanyaan terbuka) dan mengonfirmasinya ke user.
>
> **Konteks cepat:** user = toko sparepart HP (iNOX, Indonesia). Butuh cetak label SKU (QR + barcode Code128 + teks) dari daftar Excel, pakai printer label thermal **Blueprint BP-TR110 / BP-TD110D / BP-TD110**. Inspirasi: software **DLabel**. Bahasa UI: **Indonesia**. Target utama: **Chrome/Edge desktop (Windows)**; tetap jalan untuk desain di iPad/Android.

---

## 0. Ringkasan Deliverable

Bangun aplikasi web lokal, **offline-first, tanpa cloud, tanpa login, tanpa backend wajib**:

1. **Desainer label presisi mm** — elemen: teks, barcode 1D, QR, gambar, garis, kotak, nomor seri, tanggal/waktu, field database.
2. **Import Excel/CSV (mail-merge)** — 1 baris data = 1 label; cetak batch ribuan baris.
3. **Output ke printer** — beberapa jalur: WebUSB / Web Serial / jembatan lokal / cetak via driver (dialog browser) / **unduh file `.prn` (TSPL)**.
4. **Target printer** — Blueprint TR/TD Series (kompatibel **TSPL**); printer TSPL lain ikut jalan.
5. **Simulator TSPL internal** — pratinjau hasil perintah TSPL sebagai gambar 1-bit (uji tanpa hardware).

**Prinsip non-negotiable:**
- 100% offline — semua library di-vendor di `lib/`; tidak ada fetch ke internet saat runtime.
- Satu sumber kebenaran: satu modul model data, satu generator TSPL. Jangan duplikasi logika (pola GudangKu: *"the smallest change in the wrong place isn't lazy, it's a second bug"*).
- Simpan data lokal (localStorage) + ekspor/impor file JSON. Tanpa telemetri.
- Unit internal = **mm (presisi 0,1 mm)**. Konversi ke dots HANYA di generator TSPL & render 1:1.

---

## 1. Konteks User & Tujuan Bisnis

- Toko/service sparepart iPhone: baterai, LCD. SKU format `INX{id}-{n}` (contoh `INX1033-6` = Battery iPhone 13 varian LF PP). Produk punya nama, varian (grade: `BR P`, `BTA PP`, `BPE Black`, dst.), kategori, satuan, barcode.
- Kebutuhan label: **label produk** (ditempel di kemasan/barang) dan **label rak** (lokasi gudang).
- Isi label tipikal: QR (isi = SKU), barcode Code128 (isi = SKU), teks nama produk + varian + grade, opsional nomor seri/tanggal.
- Cetak per batch dari daftar Excel (hasil ekspor dari aplikasi gudang mereka / daftar manual).
- Inspirasi: **DLabel** (software Cina `dlabel.cn`, dipakai bareng printer Blueprint di Indonesia — lihat video tutorial vendor di §18). Kita tiru mekanisme & alurnya, TANPA fitur cloud/akun.
- Kenapa web lokal: konsisten dengan aplikasi lain user (GudangKu = HTML statis offline), nol instalasi, mudah dikembangkan.

---

## 2. Riset Selesai — JANGAN Riset Ulang (ini hasilnya)

### 2.1 DLabel — mekanisme yang harus ditiru

DLabel (dlabel.cn, oleh Shenzhen Yunlian Software) = editor label + cetak:

1. **Kanvas absolut berbasis mm**: setiap elemen diletakkan x/y absolut di halaman label berukuran mm. Tidak ada flow layout.
2. **Palet elemen**: teks, barcode 1D, QR, gambar, garis/rect, tanggal-waktu, nomor seri (流水号), variabel database.
3. **Properti per elemen**: font/ukuran, rotasi, perataan, tinggi barcode, tipe barcode, dsb. dalam 1 panel properti.
4. **Database / mail-merge**: koneksi ke Excel/TXT → pilih kolom → tempel ke elemen → cetak batch semua baris (pilih baris, jumlah kopi per baris).
5. **Nomor seri otomatis** + **duplikat/kopi** per label.
6. **Pengaturan printer**: pilih printer (driver Windows), kalibrasi kertas, density, kecepatan, orientasi, tes cetak.
7. **Pratinjau cetak** sebelum print + template library (banyak template industri) + simpan template ke file.
8. Lintas platform (Windows/iOS/Android) dengan sinkron cloud — **yang ini TIDAK kita tiru** (kita local-first, tanpa akun).

**Daftar paritas minimum wajib ada di aplikasi kita:**
- [x] desain absolut mm, drag/resize/rotate 90°, align + z-order
- [x] teks / barcode 1D / QR / gambar / garis / kotak
- [x] nomor seri + tanggal otomatis
- [x] import Excel/TXT → binding kolom → batch print
- [x] panel pengaturan printer (density/speed/offset/gap) + tes cetak
- [x] pratinjau + simpan/muat template
- [ ] TIDAK perlu: cloud sync, akun, kolaborasi, template store

### 2.2 Printer Blueprint — fakta hasil riset

| Item | **BP-TR110** | **BP-TD110D** | **BP-TD110** |
|---|---|---|---|
| Koneksi | USB + Serial + **LAN** | USB + Bluetooth¹ | USB |
| Metode | Direct + Transfer thermal | Direct thermal | Direct thermal |
| Resolusi | 203 dpi (konfirmasi saat konek) | **203 dpi = 8 dot/mm** | 203 dpi |
| Lebar cetak maks | 104 mm | ~104–108 mm | ~104 mm |
| Media (lebar) | **25,4 – 108 mm** | 50 – 108 mm ⚠️ (konfirmasi) | — |
| Panjang cetak | 0,5 – 254 cm | 0,5 – 254 cm | — |
| Kecepatan | — | 50–150 mm/s | — |
| Bahasa | **"Compatible with TSPL (EPL, ZPL, DPU)"** ⭐ | TSPL-series (uji tes cetak) | TSPL-series |
| Catatan vendor | spek menyebut *"(Rekomen Chrome)"* — jalur web didukung | BT hanya via app vendor Android (/iOS tidak) | — |

¹ Bluetooth TD110D: praktis **Bluetooth Classic SPP via app vendor Android** — bukan Web Bluetooth. Jangan andalkan BT dari browser.

- Driver Windows/Mac tersedia di `blueprint-indonesia.com → Bantuan → Manual Driver` (BP-TD110, BP-TD110BT, dll). App Android: "BLUEPRINT LABEL", "Blueprint Mobile Print".
- **Barcode yang didukung printer (TR110):** UPC-A/E, EAN13(JAN13), EAN8, CODE39, ITF, CODABAR, CODE93, **CODE128**, **QR**, PDF417.
- ⚠️ Angka "lebar media minimum" berbeda antar sumber iklan → jadikan **pengaturan per profil printer**, jangan hardcode. Validasi ukuran label terhadap kemampuan profil + beri peringatan lunak.
- 💡 TR110 punya **LAN** → bisa dicetak dari mana saja di jaringan yang sama (termasuk dari iPad lewat jembatan §10.3). Ini jalur terbaik untuk skenario multi-device.

### 2.3 Protokol TSPL — inti komunikasi cetak

Unit = **dots**. Konversi: `dots = round(mm × dpi / 25.4)`; pada 203 dpi → `×8` persis (1 mm = 8 dots). Semua koordinat perintah TSPL = dots dari sudut kiri-atas.

Perintah yang dipakai (syntax persis — jangan improvisasi):

```
SIZE 40 mm,30 mm            ← ukuran label; sufiks mm wajib
GAP 2 mm,0 mm               ← jarak antar label (die-cut); 0,0 = continuous
BLINE 3 mm,0 mm             ← alternatif GAP utk black-mark
DIRECTION 1                 ← arah cetak 0/1
REFERENCE 0,0               ← origin
DENSITY 8                   ← 0–15 (kegelapan)
SPEED 3                     ← 1–5 (naikkan → lebih cepat, mutu turun)
CODEPAGE 1252               ← charset
CLS                         ← hapus buffer gambar (awal tiap blok label)
TEXT 16,16,"2",0,1,1,"Battery iPhone 13"
BARCODE 16,64,"128",64,1,0,2,2,"INX1033-6"
QRCODE 240,64,M,4,A,0,"INX1033-6"
BAR 16,140,150,4            ← bar hitam terisi
BOX 16,150,300,230,2        ← outline, ketebalan 2
BITMAP 16,200,4,8,0,"FFFF0000FFFF0000"
SET TEAR ON                 ← posisi tear-off (opsional per printer)
OFFSET 0 mm                 ← koreksi feed halus (opsional)
PRINT 1,2                   ← cetak 1 set ×, 2 kopi
```

Parameter penting:
- `TEXT x,y,"font",rot,xmul,ymul,"isi"` — font built-in `"0"`–`"8"` = font titik tetap (font "0" ≈ 8×12 dot, "1" ≈ 12×20, "2" ≈ 16×24, "3" ≈ 24×32, "4" ≈ 32×48 — **tabel final wajib diverifikasi saat tes cetak fisik**). rot = 0/90/180/270.
- `BARCODE x,y,"type",height_dots,hri(0/1),rot,narrow,wide,"isi"` — type: `128, 39, 93, EAN13, EAN8, UPCA, UPCE, ITF, CODABAR, PDF417` (pakai daftar yang didukung printer §2.2).
- `QRCODE x,y,ecc,cell,mode,rot,"isi"` — ecc = L/M/Q/H; cell = lebar modul dalam dots (1–10); mode = A(auto)/M; rot 0/90/180/270.
- `BITMAP x,y,width_bytes,height_dots,mode,"hex"` — width dalam **BYTE** (= ceil(width_dots/8), tiap byte = 8 piksel horizontal, MSB kiri), height dalam dots, tiap baris di-pad ke byte. Mode 0 overwrite. ⚠️ **Bit 0 = hitam** (kebalikan intuisi ZPL) — kalau hasilnya kotak hitam penuh, bit-nya kebalik.
- Baris perintah diakhiri `\r\n`. Perintah case-insensitive (pakai huruf besar konvensi).
- Counter printer-side: `SET COUNTER @1 1` lalu `"@1"` di dalam TEXT/BARCODE, `;SET COUNTER @1 +1` untuk langkah — **opsional**; aplikasi kita default substitusi nomor seri di sisi klien (lebih mudah dipratinjau & diuji), sediakan mode printer-side sebagai opsi lanjutan.
- Tanggal: default **substitusi klien** (`$Y$`-style TSPL variable jangan diandalkan — beda firmware). Preview jadi akurat, hasil pasti.
- Kalibrasi sensor GAP dilakukan via tombol printer/utility vendor — aplikasi cukup mengirim `GAP`/`BLINE` yang benar + panduan kalibrasi.

### 2.4 Prior art — pelajari pola, jangan reinvent

| Proyek | Yang bisa dipelajari |
|---|---|
| `github.com/ibvadim/local-label` (MIT) | Web app self-hosted utk printer TSPL: template mm, geometry disimpan dalam dots, preview + **download program TSPL**, WebUSB + server-side raw (CUPS/libusb/Windows spooler), SQLite. Bahasa Python/FastAPI + frontend statis tanpa framework + Konva. |
| `@thermal-label/labelmanager-webusb` (thermal-label.github.io) | Pola WebUSB ↔ printer label (claim interface USB class 7 "Printer"), aturan permission Windows. |
| `github.com/xingrz/labelprint` | Struktur proyek: `project.toml` + file JSON per label; template parametrik. |
| `labeljetty` (PyPI) | REST API cetak utk printer USB TSPL (pola jembatan jaringan). |
| `labelixa.com/tools/tspl-command-reference` | Referensi syntax TSPL ringkas + status dukungan tiap perintah (untuk preview/validator). |

Pelajari polanya; **kode aplikasi kita tulis sendiri** (bahasa & struktur di §4), lisensi MIT jika mengadopsi potongan kode — cantumkan atribusi.

---

## 3. Ruang Lingkup

### 3.1 WAJIB (M1–M2 — tanpa ini belum selesai)
- Desainer label: elemen teks/barcode/QR/gambar/garis/kotak + drag, resize, rotasi 90°, align, z-order, undo/redo, grid + snap, zoom.
- Properti lengkap per elemen (lihat §7) yang dipetakan 1:1 ke perintah TSPL.
- Pratinjau 1:1 (rendering dots) + tab "TSPL" (teks perintah, tombol salin/unduh `.prn`).
- Simpan/muat template (localStorage) + ekspor/impor file JSON + template bawaan contoh (40×30 mm label SKU iNOX).
- Import Excel/CSV (SheetJS) + pemetaan kolom ke elemen + filter/pilih baris + kopi per baris + batch → job TSPL gabungan → unduh `.prn` / kirim ke printer.
- Jalur cetak: **unduh .prn** + **WebUSB** + **jembatan lokal** + fallback **dialog cetak browser**. (Urutan implementasi M2.)
- Pengaturan printer (profil): dpi, density, speed, gap/bline, offset, direction, codepage.
- UI Bahasa Indonesia, semua label/tombol/error.

### 3.2 SEBAIKNYA (M3 — poles)
- Simulator TSPL→kanvas (bisa dipakai walau tanpa hardware).
- Kalibrasi & kartu tes cetak (garis ukur mm, teks berbagai ukuran, barcode/QR ukuran kritis).
- Multi-select, distribusi spasi, lock elemen, atau copy-paste antar template.
- Bundel satu file HTML (pola `bundle.py` GudangKu) untuk dibawa ke device lain.
- Mode raster (opsional per elemen): teks/barcode dirender jadi BITMAP — jaminan WYSIWYG penuh di printer.

### 3.3 TIDAK dikerjakan (non-goals v1)
- Cloud sync / akun / kolaborasi / template store online.
- Bluetooth dari browser (SPP tidak tersedia di Web Bluetooth; lihat §10.4).
- Multi-label per baris (2-up/down sheet; fitur "单排双排" DLabel) — catat sebagai future.
- Integrasi langsung API iNOX (cukup import CSV/Excel di v1).
- Editor font kustom untuk font TSPL (pakai font built-in; raster mode menutup celah ini).

---

## 4. Arsitektur

**Bentuk: aplikasi statis satu folder** (pola GudangKu yang sudah terbukti untuk user ini). Tanpa build step wajib, tanpa framework berat. ES modules, `file://` atau `python3 -m http.server` sama-sama jalan (catat: WebUSB butuh secure context — lihat §10.1).

```
cetaklabel/
├─ index.html            ← shell UI, 5 tab halaman
├─ style.css
├─ js/
│  ├─ model.js           ← skema template, CRUD, validasi, migrasi versi
│  ├─ units.js           ← mm↔dots, format angka, tabel font TSPL
│  ├─ kanvas.js          ← desainer: render elemen, drag/resize/snap/align/undo
│  ├─ properti.js        ← panel properti per tipe elemen
│  ├─ preview.js         ← pratinjau 1-bit (1 canvas px = 1 dot printer)
│  ├─ tspl.js            ← GENERATOR TSPL (satu-satunya tempat emit perintah)
│  ├─ sim.js             ← simulator TSPL→canvas (parser subset, untuk uji)
│  ├─ data.js            ← import Excel/CSV, mapping kolom, transformasi baris
│  ├─ cetak.js           ← orkestrasi batch: assemble job, transport, progres, log
│  ├─ transport/
│  │   ├─ usb.js         ← WebUSB
│  │   ├─ serial.js      ← Web Serial
│  │   ├─ bridge.js      ← HTTP ke jembatan lokal 127.0.0.1:8790
│  │   ├─ dialog.js      ← cetak via driver (CSS @page mm)
│  │   └─ unduh.js       ← ekspor .prn
│  ├─ app.js             ← router tab, state global, toast/error
│  └─ lib.js             ← loader vendor lib
├─ lib/                  ← VENDORED, offline:
│  ├─ xlsx.full.min.js   ← SheetJS (Excel)
│  ├─ bwip-js.min.js     ← barcode 1D+2D (semua tipe + QR/PDF417) untuk preview & mode raster
│  └─ qrcode.min.js      ← cadangan QR (bila bwip-js tak cocok)
├─ bridge/
│  └─ bridge.py          ← jembatan lokal (lihat §10.3), stdlib + pywin32 (opsional Windows)
├─ tests/
│  └─ *.mjs              ← unit test node (pola vm + fake localStorage GudangKu)
└─ docs/
   ├─ README.md          ← cara pakai, cara pasang
   └─ PANDUAN-PRINT.md   ← panduan koneksi per jalur + kalibrasi
```

- **Versi aset**: kalau nanti menghidangkan via server + bundel, ikuti kebiasaan user: naikkan `?v=N` di SEMUA aset saat berubah (cache-busting; pernah jadi sumber "bug palsu").
- **State**: satu objek `S` di `app.js` (template aktif, data terimport, koneksi printer). Render ulang hanya bagian yang perlu (jangan rebuild dropdown user — pelajaran GudangKu).
- **Error handling global**: `window.onerror` + try/catch init → tampilkan pesan di UI (jangan pernah "layar kosong tanpa pesan").

**Alur kerja pengguna (yang harus ditiru dari DLabel):**
`Desain (tab 1) → Impor data & petakan kolom (tab 2) → Pratinjau + Cetak (tab 3) → Pengaturan profil printer (tab 4) → Kelola template (tab 5)`

---

## 5. Model Data — Skema Template (WAJIB PERSIS)

Satu template = satu file JSON. Simpan di localStorage (`cetaklabel.templates.v1`) + ekspor/impor file.

```json
{
  "v": 1,
  "id": "tpl_sku_40x30",
  "name": "Label SKU iNOX 40×30",
  "label": {
    "wmm": 40, "hmm": 30,
    "gapmm": 2, "sensor": "gap",          // "gap" | "bline" | "none"
    "dpi": 203, "direction": 1,
    "density": 8, "speed": 3,
    "offsetmm": 0, "codepage": 1252
  },
  "elements": [
    { "id": "e1", "type": "text", "xmm": 2, "ymm": 1.5, "wmm": 36, "hmm": 5,
      "rot": 0, "font": "2", "xmul": 1, "ymul": 1, "align": "left",
      "konten": "Battery iPhone 13", "bind": "nama", "prefix": "", "suffix": "" },

    { "id": "e2", "type": "barcode", "xmm": 2, "ymm": 8, "hmm": 12,
      "rot": 0, "sim": "128", "hri": true, "narrow": 2, "wide": 2,
      "konten": "INX1033-6", "bind": "sku" },

    { "id": "e3", "type": "qr", "xmm": 30, "ymm": 8, "sizemm": 9,
      "ecc": "M", "cell": 4, "mode": "A", "rot": 0,
      "konten": "INX1033-6", "bind": "sku" },

    { "id": "e4", "type": "gambar", "xmm": 26, "ymm": 1.5, "wmm": 12, "hmm": 5,
      "src": "data:image/png;base64,...", "threshold": 128, "dither": false },

    { "id": "e5", "type": "garis", "xmm": 2, "ymm": 21, "wmm": 36, "hmm": 0.5, "tebal": 4 },
    { "id": "e6", "type": "kotak", "xmm": 1, "ymm": 1, "wmm": 38, "hmm": 28, "tebal": 2, "isi": false },

    { "id": "e7", "type": "serial", "xmm": 2, "ymm": 25, "wmm": 20, "hmm": 4,
      "format": "SN-{n:5}", "mulai": 1, "langkah": 1, "reset": "batch" },

    { "id": "e8", "type": "tanggal", "xmm": 24, "ymm": 25, "wmm": 14, "hmm": 4,
      "format": "DD-MM-YYYY", "font": "1" }
  ],
  "bindings": { "sku": "SKU", "nama": "Produk" }
}
```

Aturan model:
- Semua posisi/ukuran dalam **mm, presisi 0,1 mm** (simpan number, boleh desimal). Konversi ke dots hanya saat emit TSPL atau render 1:1. Jangan simpan dots di model (kecuali cache untuk performa — hitung ulang saat load).
- `bind` = nama kolom data (bukan nilai). `konten` = nilai fallback bila tanpa data / untuk desain.
- `rot` hanya 0/90/180/270 (batasan TSPL native).
- Elemen digambar mengikuti urutan array (z-order = urutan; sediakan naik/turun).
- `v` = versi skema; sediakan fungsi migrasi (`migrasi(tpl)`), tolak file lebih baru dengan pesan jelas.
- Gambar disimpan sebagai dataURL di dalam JSON; batasi ~1 MB per gambar (peringatkan user), kalau lebih → sarankan perkecil dulu.
- Autosave draf desain (localStorage terpisah, `cetaklabel.draft.v1`) tiap perubahan (debounce 1 dtk).

---

## 6. UI Desainer — Spesifikasi

**Layout 3 panel + toolbar (adaptasi DLabel):**

```
[Toolbar: Template(baru/simpan/muat/ekspor/impor) | Undo/Redo | Zoom -/+ % | Grid on/off | Snap on/off | Pratinjau | Cetak…]
[ Palet kiri ][        KANVAS (label)        ][ Panel properti kanan ]
[ Panel daftar elemen (z-order) + status bar: pos mm / tombol nudge ]
```

**Kanvas:**
- Menampilkan label sesuai ukuran fisik, skala zoom; dinding kanvas = batas label; area luar diredupkan.
- Grid 1 mm (garis tipis) + 5 mm (tebal), bisa dimatikan. Snap ke grid 0,5 mm + snap ke tepi/tengah elemen lain (tampilkan garis bantu).
- Elemen dirender sebagai DOM absolut + SVG/canvas kecil per elemen (barcode/QR via bwip-js). 1 canvas px di "pratinjau 1:1" = 1 dot printer.
- Interaksi: klik = pilih; shift+klik = multi; drag = geser (tampil posisi live di status bar); 8 handle resize; handle rotate (hanya step 90°); tombol hapus/duplikat; kunci (`lock`) elemen; arrow keys nudge 0,5 mm (Shift = 0,1 mm).
- Align: kiri/tengah/kanan/atas/tengah-bawah + distribusi (multi-select); "rata center ke label".
- Undo/redo: stack 100 langkah (snapshot ringan), Ctrl+Z / Ctrl+Shift+Z. Shortcut: Del, Ctrl+C/V/D (duplikat), Ctrl+S (simpan).
- **Validasi live**: elemen keluar batas label → garis merah + badge warning; barcode berisi karakter tak terduga utk tipe-nya; QR kepanjangan; font-size minimum yang masih terbaca printer (barcode height < 20 dots, QR cell < 2 → warning).

**Panel properti (kanan, berubah sesuai tipe):** semua field di §7. Setiap perubahan langsung update kanvas + re-generate pratinjau. Untuk elemen dengan `bind`: dropdown kolom data yang tersedia (dari import) + tombol "uji dengan baris ke-N data".

**Halaman/tab:**
1. **Desain** — kanvas + palet + properti.
2. **Data** — import Excel/CSV, pilih sheet, header on/off, tabel pratinjau (50 baris), status baris kosong, filter (kolom = nilai), centang baris, kolom "jumlah kopi" opsional, ringkasan "akan mencetak N label".
3. **Cetak** — pilih template, pilih profil printer, pratinjau per baris (dengan navigasi baris), tombol "Tes cetak 1 label", "Cetak Semua" (progres per item + log status), opsi nomor seri mulai dari berapa, ringkasan total.
4. **Pengaturan** — profil printer (CRUD), kalibrasi (sensor, density/speed test), teks uji.
5. **Template** — daftar template (nama, ukuran, tanggal ubah), aksi: baru/rename/duplikat/hapus/ekspor/impor/ekspor semua.

---

## 7. Tipe Elemen — Detail Lengkap

Format tiap elemen: **properti UI → mapping TSPL → aturan validasi/preview**.

### 7.1 Teks
- Properti: konten, bind kolom, prefix/suffix, font ("0"–"4" + tabel ukuran dot), xmul/ymul (1–10), rot, align (kiri/tengah/kanan dalam lebar `wmm`), wrap on/off (bila wrap: pecah jadi beberapa baris TEXT, hitung lebar karakter dari tabel font ≈ lebar_dot_per_karakter × xmul), jarak baris.
- TSPL: satu perintah `TEXT` per baris; `align` → hitung x offset klien-side (printer tidak punya align); wrap → beberapa `TEXT`.
- Preview: render pakai font kecil canvas yang mendekati metrik font dot (beri catatan "preview mendekati; verifikasi via tes cetak"). Untuk WYSIWYG penuh: mode raster §8.4.
- Validasi: peringatan bila hasil estimasi lebih lebar dari `wmm`.

### 7.2 Barcode 1D
- Properti: tipe (`128, 39, 93, EAN13, EAN8, UPCA, UPCE, ITF, CODABAR` — sesuaikan dengan daftar printer §2.2), konten/bind, tinggi (dots, dari `hmm` × dpi/25.4), HRI on/off, narrow (1–10), wide (2–3), rot.
- TSPL: `BARCODE x,y,"type",h,hri,rot,narrow,wide,"isi"`.
- Validasi per tipe: EAN13/EAN8/UPC → cek digit + checksum; ITF → jumlah digit genap; Code39 → charset; 128 → apa saja (ASCII); tampilkan badge error spesifik sebelum cetak (jangan biarkan printer mencetak sampah).
- Preview: bwip-js ke canvas dengan ukuran px = dots (agar modul bar jatuh di pixel grid).

### 7.3 QR
- Properti: konten/bind, ecc (L/M/Q/H), cell width dots (1–10), mode A/M, rot, `sizemm` (info; ukuran asli = jumlah modul × cell).
- TSPL: `QRCODE x,y,ecc,cell,mode,rot,"isi"`.
- Validasi: estimasi jumlah modul (versi QR) dari panjang konten + ECC → tampilkan "akan jadi X × Y dots"; warning bila > ruang yang tersedia/keluar label.
- Preview: qrcode-generator/bwip-js, cell = px.

### 7.4 Gambar (logo/foto)
- Properti: src (PNG/JPG → dataURL), wmm/hmm, threshold (level hitam-putih 0–255), dither (Floyd–Steinberg on/off, untuk foto), inverter.
- Pipeline cetak: gambar → render ke canvas ukuran dots (wmm×dpi/25.4 × hmm×dpi/25.4) → grayscale → threshold/dither → 1-bit → hex string → `BITMAP x,y,wBytes,h,0,"..."`.
- ⚠️ Bit 0 = hitam (lihat §2.3); tulis unit test konversi dengan pola uji (mis. kotak papan catur 8×8 → `AA55AA55...`). Sertakan "inverter" sebagai tombol penyelamat bila hasil fisik terbalik.
- Validasi: peringatan ukuran data (ukuran byte BITMAP ≈ w×h/8); untuk gambar besar tawarkan downscale.

### 7.5 Garis & Kotak
- Garis: wmm/hmm (tebal = sisi pendek), → `BAR x,y,w,h` (bar terisi).
- Kotak: lebar/tinggi/tebal garis, `isi` (fill/none) → `BOX x1,y1,x2,y2,tebal` atau `BAR` untuk isi.

### 7.6 Nomor Seri
- Properti: format (`{n}` polos, `{n:5}` pad 5 digit nol), mulai, langkah, reset (`batch` = mulai dari `mulai` tiap kali cetak / `lanjut` = simpan posisi terakhir di pengaturan).
- Substitusi di sisi klien per label (bukan SET COUNTER) — deterministic & bisa dipratinjau. Sediakan opsi "pakai counter printer" di lanjutan (non-v1).
- Validasi: warning bila panjang nomor melebihi ruang.

### 7.7 Tanggal/Waktu
- Properti: format token (`DD-MM-YYYY`, `YYYY-MM-DD`, `DD/MM/YY HH:mm`), sumber: waktu cetak.
- Substitusi saat job dibangun (per batch; konsisten untuk semua label dalam 1 batch — configurable "per label" tidak perlu).

### 7.8 Field Database (binding)
- Bukan tipe baru — semua elemen konten dapat `bind` ke kolom data (§9). Bila data belum diimpor & bind diisi → elemen menampilkan placeholder `{{kolom}}` + badge.

---

## 8. Generator TSPL — Spesifikasi Teknis

Modul `tspl.js` = **satu-satunya** tempat perintah TSPL dibuat. API:

```js
// Fungsi murni, mudah diuji:
genBlokLabel(tpl, baris, ctx) → string       // satu label (CLS..PRINT 1,1)
genJob(tpl, baris[], opsi) → string          // gabungan N label + header (SIZE/GAP/DIRECTION/DENSITY/SPEED/CODEPAGE)
genPratinjau(tpl, baris) → {perintah: [...]} // untuk tab TSPL & simulator
```

Aturan:
1. **Header job** (sekali per job): `SIZE`, `GAP`/`BLINE`/tidak ada, `DIRECTION`, `CODEPAGE`, `DENSITY`, `SPEED`, `SET TEAR` (opsional), `OFFSET` (opsional).
2. **Blok per label**: `CLS` → elemen sesuai z-order → `PRINT 1,1`. Untuk N kopi identik: `PRINT 1,N`. Untuk batch berbeda per baris: blok `CLS…PRINT 1,1` diulang per baris (byte-stream berurutan — dijaga urutan; uji dengan printer fisik; ini pola yang lazim).
3. Konversi: `mm→dots = Math.round(mm * dpi / 25.4)`; semua koordinat integer.
4. Escape konten: kutip ganda diganti; karakter non-ASCII → lihat codepage; bila ada karakter tak bisa direpresentasikan (misal huruf aksen/langka di luar codepage) → **auto-fallback raster elemen itu** + warning jelas di UI ("beberapa teks dirender sebagai gambar karena font printer tidak mendukung karakter ini").
5. **Chunked write**: transport mengirim buffer besar secara dicicil (mis. 4–16 KB per `transferOut`) dengan `await` sikuensial; jangan kirim 1 MB sekaligus (printer buffer terbatas).
6. Tab "TSPL": tampilkan teks perintah rapi (satu per baris), tombol **Salin** & **Unduh .prn** (nama file: `{template}_{timestamp}.prn`), plus "Unduh 1 label contoh".
7. `sim.js` (simulator): parser subset (SIZE, CLS, TEXT, BARCODE(perkiraan), QRCODE(perkiraan), BAR, BOX, BITMAP) → render ke canvas. Dipakai: (a) fitur in-app "Lihat perkiraan hasil", (b) verifikasi otomatis di test. Bitmap dirender eksak dot-per-dot; barcode/QR digambar via bwip-js sesuai parameter; TEXT pakai font bitmap sederhana.
8. **Bit exactness**: render 1:1 (`1 px = 1 dot`) untuk pratinjau & kartu tes. Jangan pakai CSS mm untuk pratinjau — hitung px = dots, tampilkan diskalakan fit (integer scale bila perlu).

### 8.1 Contoh output golden (untuk unit test)

Template 40×30 mm, dpi 203, baris `{SKU:"INX1033-6", Produk:"Battery iPhone 13"}`:

```
SIZE 40 mm,30 mm
GAP 2 mm,0 mm
DIRECTION 1
CODEPAGE 1252
DENSITY 8
SPEED 3
CLS
TEXT 16,12,"2",0,1,1,"Battery iPhone 13"
BARCODE 16,64,"128",64,1,0,2,2,"INX1033-6"
QRCODE 240,64,M,4,A,0,"INX1033-6"
BAR 16,152,288,4
PRINT 1,1
```

(16 dots = 2 mm; 288 dots = 36 mm. Unit test membandingkan string persis — normalisasi akhir baris ke `\r\n`.)

### 8.2 Nilai default yang disarankan
- 203 dpi · DENSITY 8 · SPEED 3 · GAP 2,0 mm · DIRECTION 1 · CODEPAGE 1252.
- Ukuran font teks default: "2" (16×24 dot) untuk teks isi; "3" untuk judul.
- QR default: ECC M, cell 4; BARCODE default: narrow 2, wide 2, hri on, tinggi 64 dots.

### 8.3 Jebakan yang wajib ditangani (pernah menggigit di proyek sejenis)
- BITMAP: bit 0 = hitam; baris padding ke byte; width dalam byte bukan dot. → unit test dengan pola fixture.
- Font TSPL fixed-size: teks "tinggi berapa mm?" = tinggi_dot × xmul / dpi × 25.4 — hitung dan tampilkan di UI, jangan asal.
- Codepage: default 1252/437; karakter di luar itu diam-diam jadi sampah → deteksi & raster-fallback (§8 aturan 4).
- 300 dpi vs 203 dpi: template menyimpan dpi target; bila profil printer berbeda → **warning + opsi konversi** (dimensi tetap mm, jumlah dots berubah).
- `GAP` salah → label bergeser; sediakan offset kalibrasi (§11).

### 8.4 (M3) Mode raster
Toggle per template atau per elemen: seluruh label dirender jadi 1 bitmap monokrom (semua elemen di-rasterisasi pada grid dots printer) → `BITMAP` tunggal. Kelebihan: 100% WYSIWYG, font/gambar apa pun. Kekurangan: byte besar (40×30 mm @203dpi ≈ 320×240 dot ≈ 9,6 KB per label — masih wajar), printer hanya menerima gambar (tak ada info barcode — untuk keperluan internal OK).

---

## 9. Import Data & Mail-Merge

- Library: **SheetJS** (`xlsx.full.min.js`) untuk `.xlsx/.xls`; parser CSV bawaan (delimiter auto: `,` `;` `\t`) — file iNOX memakai `;`.
- Alur: pilih file → pilih sheet (bila banyak) → deteksi baris header (bisa di-toggle, geser baris header) → tabel pratinjau.
- **Tabel data**: tampilkan maks 50 baris pertama (virtual jika perlu), checkbox pilih baris, "Pilih semua / kosongkan", filter cepat per kolom, badge jumlah baris kosong/dobel.
- **Mapping**: setiap elemen ber-`bind` memilih kolom via dropdown (auto-match nama header ≈ nama bind, case-insensitive). Tersedia juga kolom spesial: `{#baris}`, `{#baris1}` (mulai 1), `{#tanggal}`, `{#waktu}`, `{#serial}` (lihat elemen serial).
- **Kopi per baris**: (a) kolom "jumlah" opsional dari file, (b) kolom angka manual di UI, (c) global 1. Prioritas: manual > kolom file > global.
- **Transformasi nilai**: prefix/suffix ada di elemen; tambahan per-kolom: trim, uppercase, format angka desimal, format tanggal (jika Excel menyimpan Date — konversi konsisten ke string `dd-mm-yyyy`, TANPA timezone drift).
- **Ringkasan sebelum cetak**: "N baris terpilih → M label (+ K dari kopi) → perkiraan X mm kertas". Tombol "Cetak semua" disabled bila 0 label.
- **Batch run** (tab Cetak): bangun job penuh (string TSPL) → kirim via transport terpilih; progres per item ("142/300 · INX1033-6"); tombol Stop (hentikan setelah label saat ini selesai); log hasil (timestamp, baris, sukses/gagal) yang bisa diunduh `.csv`.
- **Idempotensi**: simpan log batch terakhir; jika user menekan "Cetak semua" lagi setelah gagal di tengah, tawarkan "lanjutkan dari label ke-142".
- Encoding: file CSV dari Excel Indonesia sering CSV-1252/UTF-8 BOM → deteksi BOM, fallback Latin-1 + peringatan bila karakter rusak.
- Contoh kolom rekomendasi (ekspor dari GudangKu/iNOX): `SKU, Produk, Varian, Kategori, Satuan, Barcode` — aplikasi TIDAK mematok header; apapun bisa dipetakan.

---

## 10. Transport Cetak

Matriks jalur (tampilkan di UI sebagai "Pilih cara cetak"):

| Jalur | USB | Serial | LAN | Bluetooth | Jalan di |
|---|---|---|---|---|---|
| **Unduh .prn** | — | — | — | — | semua platform (tool lain / copy manual) |
| **WebUSB** | ✅ | ✗ | ✗ | ✗ | Chrome/Edge desktop; Android Chrome |
| **Web Serial** | ✅ (COM) | ✅ | ✗ | ✗ | Chrome/Edge desktop |
| **Jembatan lokal** (§10.3) | ✅ (spooler RAW) | ✅ (opsional pyserial) | ✅ (TCP 9100) | ✗ | Windows/Linux/macOS (Python); di iPhone/iPad: iSH (LAN saja) |
| **Cetak via driver** (§10.5) | ✅ | ✅ | ✅ | ✅(vendor app) | semua OS yang punya driver printer |

### 10.1 WebUSB
```js
const dev = await navigator.usb.requestDevice({ filters: [{ classCode: 7 }] }); // class 7 = Printer; fallback: pilih dari semua device
await dev.open();
await dev.selectConfiguration(1);
const alt = dev.configuration.interfaces.find(i => i.alternate.interfaceClass === 7)?.alternate;
await dev.claimInterface(alt.interfaceNumber);
const ep = alt.endpoints.find(e => e.direction === 'out' && e.type === 'bulk');
await dev.transferOut(ep.endpointNumber, bytes); // bytes = Uint8Array TSPL, dicicil §8.5
```
- Syarat: **secure context** → https atau `http://localhost`. `file://` *boleh jadi* jalan di Chrome tapi jangan diandalkan — deteksi `navigator.usb` dan tampilkan pesan panduan bila tidak tersedia.
- ⚠️ **Windows**: kalau driver vendor (USBPRINT) sudah mengikat printer, WebUSB tidak bisa claim interface → fallback: jembatan lokal (§10.3) ATAU ganti driver ke WinUSB via Zadig (dokumentasikan risiko: driver vendor tidak jalan lagi — sarankan jembatan sebagai opsi utama di Windows).
- Simpan `vendorId/productId` yang pernah diizinkan (localStorage) + tombol "Hubungkan ulang" (`getDevices()`).

### 10.2 Web Serial
- Untuk TR110 port serial (dan printer lain ber-port serial). `navigator.serial.requestPort()` → `port.open({baudRate})` (default 9600, opsi 115200; putuskan dari tes) → `writer.write(bytes)`.
- Sediakan UI pilih baud + tombol diagnosa (kirim `\r\n`, tunggu status).

### 10.3 Jembatan Lokal (`bridge.py`) — jalur paling universal
HTTP server kecil di `127.0.0.1:8790` (bind lokal saja), tanpa dependensi selain stdlib (+ `pywin32` opsional di Windows):

```
GET  /status   → {ok:true, os:"windows", versi:"1.0", printer:[{nama, driver, default:true}]}
POST /print    → {mode:"spool", printer:"Blueprint BP-TD110", data_b64:"..."}       # Windows RAW spooler / CUPS
                 {mode:"tcp", host:"192.168.1.50", port:9100, data_b64:"..."}       # langsung ke printer LAN
                 {mode:"file", path:"/tmp/job.prn", data_b64:"..."}                  # debug
GET  /jobs/:id → status job terakhir
```

Implementasi:
- **Windows + driver vendor**: `win32print.OpenPrinter(nama)` → `StartDocPrinter(..., ("label", None, "RAW"))` → `WritePrinter(bytes)` → `EndDocPrinter`. Inilah cara mencetak raw TSPL lewat driver yang sudah terpasang (paling andal utk TR/TD di Windows).
- **Linux/macOS**: `lp -d <printer> -o raw <file>` (CUPS) atau tulis langsung ke device USB (`/dev/usb/lp0`) bila ada.
- **TCP**: `socket.create_connection((host, 9100))` — TR110 punya LAN; printer label 9100 umum.
- CORS: izinkan origin aplikasi (`Access-Control-Allow-Origin: *` di bind lokal; tambahkan `Access-Control-Allow-Private-Network: true` untuk Chrome PNA).
- UX: aplikasi di browser mendeteksi `http://127.0.0.1:8790/status` — bila tidak ada, tampilkan panduan "jalankan `python3 bridge.py`" + tombol unduh file bridge.
- **Skenario khusus iPhone/iPad (iSH)**: user punya lingkungan iSH — jembatan bisa dijalankan DI iSH untuk printer LAN (`python3 bridge/bridge.py --tcp 192.168.x.x:9100`), halaman app dihidangkan `python3 -m http.server`, dibuka di browser → cetak via LAN tanpa PC. Dokumentasikan sebagai jalur "iPad-only (LAN)". (iSH tidak punya akses USB/BT — jangan janjikan selain LAN.)

### 10.4 Bluetooth — batasan yang harus ditulis jujur di UI
- TD110D memakai **Bluetooth Classic (SPP)** yang **tidak bisa** diakses Web Bluetooth (hanya BLE/GATT). Jangan bangun fitur ini di v1; jangan menyesatkan user. Catat: cetak dari HP ke TD110D hanya via app vendor (Android) — di luar lingkup.
- Sediakan kode transport `ble.js` yang **dormant** (feature-detect) bila kelak ada printer BLE-transparan (service UART umum). 

### 10.5 Cetak via driver (fallback universal)
- Render label ke **PNG resolusi printer** (px = mm × dpi/25.4), sisipkan di halaman dengan CSS: `@page { size: 40mm 30mm; margin: 0 }` + `img { width: 40mm; height: 30mm }`.
- Dialog: `window.print()`; tampilkan panduan: skala **100%**, margin **None**, background ON, "Print using system dialog" bila perlu.
- Kualitas: bergantung driver (GDI) — cukup untuk teks/QR; untuk barcode produksi sarankan jalur raw. Sediakan "kartu tes" (ruler + barcode kecil) untuk memverifikasi skala 1:1.

---

## 11. Kalibrasi & Kualitas Cetak

- **Kartu Tes Cetak** (template bawaan): garis ukur 10/20/30 mm, lingkar crosshair origin, teks font "0"–"3", barcode EAN13 + Code128 (narrow 2), QR (cell 2/3/4), mengisi label 40×30 mm.
- **Kontrol cetak** (di profil printer): DENSITY (0–15), SPEED (1–5), OFFSET mm (feed halus), arah DIRECTION, GAP/BLINE mm.
- Panduan kalibrasi (docs): (1) pastikan roll terpasang & sensor gap bersih; (2) kalibrasi sensor via tombol printer/utility vendor; (3) cetak kartu tes; (4) cek skala ruler (115 mm? → sesuaikan offset); (5) cek kontras — naikkan DENSITY bila bar tipis putus; (6) simpan ke profil.
- Checklist kualitas barcode: scan hasil cetak dengan HP (semua tipe yang dipakai) — QR & Code128 minimal; uji ukuran minimum (label kecil).

---

## 12. Penyimpanan & File

- `localStorage`:
  - `cetaklabel.templates.v1` — array template
  - `cetaklabel.draft.v1` — draf aktif (autosave)
  - `cetaklabel.profiles.v1` — profil printer
  - `cetaklabel.dataSnapshot.v1` — data terakhir diimpor (opsional, batasi ukuran — simpan maks ~5.000 baris; lebih → jangan persist, tahan di memori)
  - `cetaklabel.logCetak.v1` — log batch terakhir (untuk lanjutkan)
- Ekspor/impor: `{aplikasi:"cetaklabel", v:1, template:[...]}` file `.json` (satu template & semua). Ekspor pengaturan profil terpisah.
- Tombol "Bersihkan data lokal" dengan konfirmasi ganda.
- Backup otomatis: simpan 5 versi terakhir tiap template (rotasi) di key `cetaklabel.backup.v1` — pola backup yang terbukti menyelamatkan di proyek GudangKu.

---

## 13. Non-Fungsional

- **Offline 100%**: buka dari `file://` atau server lokal; tidak ada request jaringan selain ke `127.0.0.1` / printer LAN.
- **Performa**: import 5.000 baris < 1 dtk; assemble job 5.000 label < 2 dtk; preview tetap 60fps saat drag (render elemen berat di-cache).
- **Ketahanan**: semua operasi file/lokal dibungkus try/catch dengan pesan Indonesia; jangan pernah gagal diam-diam. Log internal ringan (maks 1.000 baris di memori) + ekspor.
- **Kompatibilitas browser**: Chrome/Edge 110+ (target utama, semua fitur); Firefox (desain + unduh .prn; tanpa WebUSB/Serial); Safari/iOS (desain + unduh + jembatan). Tampilkan matriks dukungan di Pengaturan.
- **Aksesibilitas dasar**: fokus keyboard, kontras memadai, label form.
- **Lisensi**: aplikasi milik user (private). Vendor lib: SheetJS (Apache-2.0 community), bwip-js (MIT), qrcode-generator (MIT). Catat lisensi di docs.

---

## 14. Integrasi Ekosistem (opsional — siapkan kail, jangan kopel)

- **v1 tetap mandiri.** Integrasi cukup via file: user mengekspor daftar produk dari aplikasi lain → import CSV/Excel di CetakLabel.
- Kolom ekspor yang cocok dari iNOX/GudangKu: `SKU, Produk, Varian, Kategori, Satuan` (± `Barcode`). Mapping contoh utk label SKU: `sku`→barcode+QR, `Produk`→teks utama, `Varian`→teks kedua.
- **Hook masa depan** (jangan dibangun dulu, cukup sisakan pintu): `?impor=<url-file>`, atau tombol "Cetak Label" di GudangKu yang membuka CetakLabel dengan data ter-prefill (keduanya offline — pakai file / clipboard JSON). Desain API internal agar `data.js` bisa menerima array objek selain File.
- JANGAN menyentuh data iNOX/GudangKu dari aplikasi ini. Tanpa fetch ke inox.my.id. Satu arah: file keluar → file masuk.

---

## 15. Testing & Verifikasi (WAJIB — pola GudangKu)

Gunakan **node + vm + fake localStorage** (pola `test-*.mjs` GudangKu) untuk modul murni; browser untuk UI.

**Unit test (wajib hijau sebelum lanjut milestone):**
1. `units`: mm↔dots di 203/300 dpi (nilai batas: 0,1 mm; angka besar; pembulatan konsisten).
2. `tspl`: **golden string** §8.1 di-bandingkan persis; job 3 baris → 3 blok `CLS…PRINT 1,1`; `PRINT 1,N` untuk kopi; header benar; `\r\n` konsisten.
3. Escape & codepage: kutip, karakter aneh, fallback raster memicu warning.
4. `bitmap`: konversi gambar fixture → hex yang diharapkan (pola papan catur, garis, kotak penuh; kasus lebar tidak habis dibagi 8).
5. Barcode validasi: EAN13 checksum benar/salah, ITF genap/ganjil, Code39 charset.
6. `data`: parse CSV delimiter `;` + BOM; xlsx fixture 3 baris; auto-match bind; kopi per baris; filter; kolom kosong → peringatan.
7. Serial/tanggal: format `{n:5}`, reset batch, format tanggal tanpa timezone drift.
8. Model: round-trip JSON (ekspor→impor = identik), migrasi versi, template rusak ditolak dengan pesan.
9. `sim`: perintah golden → snapshot pixel tertentu (mis. piksel di koordinat teks/bar).

**Kebijakan mutasi (mutation check)**: setiap kali test baru, balikkan 1 baris implementasi → test HARUS gagal. Test yang terlihat hijau padahal tak menguji apa-apa (assert over-broad, stub tidak setia browser) adalah pelajaran pahit dari proyek sebelumnya — **stub harus setia perilaku browser** (mis. `<select>` me-reset value saat opsi diganti).

**Browser E2E (minis:// browser / Chrome):**
- Buka app → buat template → taruh elemen → cek koordinat di tab TSPL.
- Import fixture xlsx → mapping → unduh .prn → **byte dibandingkan dengan golden generator** (via mock transport yang merekam byte; JANGAN pernah kirim ke printer user pada saat dev tanpa izin).
- Screenshot kanvas utk pemeriksaan visual.

**Uji printer fisik (oleh user, didampingi):** kartu tes → cek skala & kontras → scan barcode → batch 20 label → konfirmasi.

**Larangan**: jangan uji dengan data produksi user; jangan cetak massal tanpa persetujuan; jangan ubah file/folder proyek lain.

---

## 16. Milestone & Kriteria Selesai

**M0 — Kerangka (0,5 hari)**
- Struktur folder + index.html + router tab + model + units + test runner.
- AC: `node tests/units.mjs` hijau; app terbuka menampilkan tab kosong berfungsi.

**M1 — Desainer + TSPL + Impor (inti, ±2–3 hari)**
- Kanvas + 6 tipe elemen + properti + undo + tab TSPL + unduh .prn + import Excel/CSV + mapping + batch builder + template simpan/muat.
- AC: (a) template 40×30 contoh bawaan memuat benar; (b) import fixture 3 baris → job 3 label; (c) golden test TSPL hijau; (d) unduh .prn bisa dicetak dari PC user via tool mentah mekanis sederhana (test manual user: kirim file ke printer via `copy /b file.prn \\?printer` atau lewat bridge M2 — minimal dengan cara "mode file" bridge).

**M2 — Transport cetak (±1–2 hari)**
- WebUSB + jembatan lokal + fallback dialog + profil printer + tes cetak + progres batch + log.
- AC: (a) tes cetak 1 label sukses dari Chrome Windows via jembatan (spooler RAW); (b) via LAN TCP dari iPad/iSH sukses (jika TR110 tersedia); (c) WebUSB tervalidasi di lingkungan yang mendukung (mac/Linux/Android), didokumentasikan keterbatasan Windows; (d) panduan PANDUAN-PRINT.md lengkap per jalur.

**M3 — Poles (±1–2 hari)**
- Simulator visual, multi-select & distribute, kartu tes cetak, bundel 1 file, ekspor/impor semua, pemolesan UI/UX + pesan error, dokumentasi lengkap.
- AC: bundel dibuka via `file://` langsung jalan; simulator menampilkan hasil yang sama dgn pratinjau; semua test suite hijau; mutation check dilakukan & dicatat.

**Definisi selesai keseluruhan:** user bisa (1) mendesain label sendiri, (2) impor xlsx, (3) mencetak batch nyata dari PC/ke printer, (4) semua tanpa internet, (5) terdokumentasi & teruji.

---

## 17. Pertanyaan Terbuka — TANYAKAN KE USER SEBELUM/SAAT MULAI

1. **Printer mana persisnya** yang dipakai harian? (TR110? TD110D? dua-duanya?) 
2. **Device pengoperasi**: Windows PC? (Chrome versi?) — atau mau dari iPad/iPhone juga? (menentukan prioritas jalur: jembatan/LAN vs WebUSB)
3. **Koneksi harian** printer: USB ke PC? LAN? 
4. **Ukuran label (roll) yang sudah dibeli**: lebar × tinggi mm, jarak gap mm — untuk preset & validasi.
5. **Contoh 1 label nyata** yang diinginkan: field apa saja, mana QR/barcode/teks, posisi kasar (sketsa/foto OK).
6. **Nomor seri** dipakai atau tidak? format?
7. **Nama aplikasi** (usulan: "CetakLabel" / "LabelKu by iNOX") — konfirmasi.
8. Apakah butuh **mode gelap** / mengikuti preferensi sistem? (kecil, tanyakan sekalian)

---

## 18. Sumber Riset (untuk referensi pembangun)

- DLabel: `dlabel.cn` (+ helpcenter/tutorial); video tutorial vendor: "Tutorial print label barcode di komputer pakai printer Blueprint TR110" (YouTube, Blueprint Indonesia) & "Cara print label pakai DLABEL Desktop".
- Blueprint Indonesia: `blueprint-indonesia.com/Bantuan/Manual-Driver.htm` (driver & utility), halaman produk BP-TR110 / BP-TD110D/X (`blueprint-indonesia.id`), spek distributor (ditekno.id, mdp.co.id, els.id).
- TSPL: manual resmi "TSC TSPL/TSPL2 Programming Language" (manuals.plus, scribd, mirror vendor); ringkasan: `labelixa.com/tools/tspl-command-reference`.
- Prior art: `github.com/ibvadim/local-label`; `github.com/thermal-label` (labelmanager-webusb); `github.com/xingrz/labelprint`; `labeljetty` (PyPI); PrinterWebSocket (`tawsiftorabi.github.io`).
- Lib: SheetJS `cdn.sheetjs.com` (vendor file-nya!), bwip-js `github.com/metafloor/bwip-js`, qrcode-generator `github.com/kazuhikoarase/qrcode-generator`.

---

## 19. Ringkasan Jebakan — Baca Sebelum Coding

1. `BITMAP` bit **0 = hitam**; width = byte; row padding — uji dengan fixture.
2. WebUSB di **Windows** diblok driver vendor → rancang jembatan sebagai jalur utama Windows sejak awal.
3. Bluetooth printer ini (SPP classic) **tidak bisa** dari browser — jangan dibangun, tulis batasannya di UI.
4. **Codepage** printer terbatas → deteksi karakter → fallback raster + warning (jangan diam-diam).
5. Preview ≠ hasil fisik untuk FONT (font printer = bitmap fixed-size). Selalu sediakan tes cetak fisik + mode raster.
6. Jangan kirim job besar sekali gas — **chunk**.
7. Kalibrasi GAP/sensor + density adalah sumber 90% masalah "hasil tidak rapi" — sediakan panduan & kartu tes.
8. Download `.prn` harus SELALU ada sebagai jalan terakhir (user bisa kirim manual dengan tool apa pun).
9. Semua angka ukuran bisa berbeda antar model/firmware → **profil printer sebagai data, bukan hardcode**.
10. Uji logika dengan test node murni; uji fisik hanya dengan persetujuan user; jangan pernah pakai perangkat/data user sebagai bak uji.

— AKHIR PROMPT —
