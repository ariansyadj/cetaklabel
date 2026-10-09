#!/usr/bin/env python3
"""zpl.py — penerjemah TSPL -> ZPL untuk CetakLabel Bridge (stdlib saja).

Latar: app selalu mengirim TSPL (lihat app/js/tspl.js). Kalau printer
terkunci mode ZPL (mis. BP-TR110(ZPL)), byte TSPL dibuang diam-diam
sementara ZPL tercetak. Dengan mode ini bridge menerjemahkan subset
perintah yang dihasilkan app menjadi ZPL setara sebelum dikirim.

Cakupan (cukup untuk output app): SIZE/GAP/DIRECTION/DENSITY/SPEED/
CODEPAGE/CLS/TEXT/BARCODE/QRCODE/BAR/BOX/BITMAP/PRINT.
Bukan TSPL umum — perintah di luar subset diabaikan per baris.

Satuan: dot printer dipakai apa adanya (203 dpi = 8 dot/mm di kedua sisi).
BITMAP: TSPL bit 0 = hitam, ZPL 1 = hitam -> bit dibalik.
Input non-TSPL (mis. sudah ^XA) dilewatkan apa adanya (passthrough).
"""

FONT_TSPL = {  # lebar x tinggi dots skala 1x (sama dgn app/js/units.js)
    "0": (8, 12), "1": (12, 20), "2": (16, 24), "3": (24, 32),
    "4": (32, 48), "5": (48, 64), "6": (16, 16), "7": (16, 20),
    "8": (24, 28),
}
# Kelipatan skala X/tinggi yang diterima font skala ZPL (^A0). TSPL sembarang
# xmul/ymul; ZPL hanya bilangan bulat -> pembulatan bikin teks lebih besar dari
# model (dulu ini sebab teks "tidak sinkron" dgn preview: tinggi cetak lebih
# tinggi dari jarak X/Y yang dihitung app). 0 = tak ada padanan pas.
SKALA_ZPL = (1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 24, 32, 40, 48, 64)
LERBAR_MULT = 10  # pilihan lebar/huruf font skala (0 = auto) -> rasio 1..10
BAR_ZPL = {  # sim TSPL -> huruf ^B ZPL (tak dikenal -> C = Code128)
    "128": "C", "39": "3", "EAN13": "E", "EAN8": "8",
    "UPCA": "U", "UPCE": "9", "ITF": "2", "CODABAR": "J",
}
ROT_ZPL = {"0": "N", "90": "R", "180": "I", "270": "B"}


def _dekat_zpl(nilai, pilihan):
    """Pilihan kelipatan terdekat dari tabel (min selisih). 1 kalau kosong."""
    if not pilihan:
        return 1
    return min(pilihan, key=lambda v: abs(v - nilai))


def _pecah_argumen(rest):
    """Pisahkan argumen koma, hormati tanda kutip (tanpa kutip di hasil)."""
    out, kini, kutip = [], "", False
    for c in rest:
        if c == '"':
            kutip = not kutip
            continue
        if c == "," and not kutip:
            out.append(kini.strip())
            kini = ""
            continue
        kini += c
    out.append(kini.strip())
    return out


def _esc_fd(s):
    """Escape isi ^FD: backslash, ^, ~ (pasangan ^FH backslash)."""
    return (s.replace("\\", "\\\\").replace("^", "\\5E").replace("~", "\\7E"))


def _ke_mm(s):
    s = s.strip()
    try:
        n = float(s.split()[0])
    except (ValueError, IndexError):
        return 0.0
    if s.lower().rstrip().endswith("mm"):
        return n
    return n * 25.4  # tanpa satuan = inci (ikut TSPL)


def tspl_ke_zpl(data):
    """bytes TSPL -> bytes ZPL (satu label ZPL per blok CLS..PRINT)."""
    try:
        teks = data.decode("utf-8")
    except UnicodeDecodeError:
        teks = data.decode("utf-8", "replace")
    if teks.lstrip().upper().startswith("^XA"):
        return data  # sudah ZPL -> teruskan

    media_dots, h_dots = 840, 152
    density_md, speed_pr = 16, "6"
    gap_md = 24  # GAP 3 mm @203dpi — media TSPL default (BP-DTS33193)
    blok_saat_ini, hasil = [], []
    ketemu_tspl = False

    def tutup_blok():
        if not blok_saat_ini:
            return
        # ^LL = panjang label termasuk gap (TSPL GAP = jarak ke label berikut).
        # Tanpa menambahkan gap ke ^LL, printer menganggap label = 19 mm saja,
        # sehingga feed kurang 3 mm tiap label -> gambar menumpuk di GAP
        # (QR terlihat "di antara 2 kertas"). ^MNN aktifkan media gap; panjang
        # gap sudah terwakili di ^LL jadi tak perlu ^MNgap (yang justru bikin
        # salah skala di firmware ini).
        panjang = h_dots + gap_md
        z = ["^XA", "^LH0,0", "^PW%d" % media_dots, "^LL%d" % panjang,
             "^MNN", "^PR%s" % speed_pr, "^MD%d" % density_md, "^FH\\"]
        z.extend(blok_saat_ini)
        z.append("^PQ1")
        z.append("^XZ")
        hasil.append("\r\n".join(z))
        del blok_saat_ini[:]

    for baris in teks.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        b = baris.strip()
        if not b:
            continue
        sp = b.find(" ")
        cmd = b if sp == -1 else b[:sp].upper()
        rest = "" if sp == -1 else b[sp + 1:]
        if cmd in ("SIZE", "GAP", "BLINE", "DIRECTION", "DENSITY", "SPEED",
                   "CODEPAGE", "OFFSET", "CLS", "TEXT", "BARCODE", "QRCODE",
                   "BITMAP", "BAR", "BOX", "PRINT"):
            ketemu_tspl = True
        if cmd == "SIZE":
            a = _pecah_argumen(rest)
            media_dots = round(_ke_mm(a[0]) * 8)
            h_dots = round(_ke_mm(a[1]) * 8) if len(a) > 1 else h_dots
        elif cmd == "GAP":
            gap_md = max(0, round(_ke_mm(_pecah_argumen(rest)[0]) * 8))
        elif cmd == "DENSITY":
            try:
                density_md = max(0, min(30, int(rest.split(",")[0]) * 2))
            except ValueError:
                pass
        elif cmd == "SPEED":
            speed_pr = {"1": "2", "2": "4", "3": "6", "4": "8", "5": "12"}.get(
                rest.split(",")[0].strip(), "6")
        elif cmd == "CLS":
            tutup_blok()
        elif cmd == "TEXT":
            a = _pecah_argumen(rest)
            if len(a) < 7:
                continue
            fw, fh = FONT_TSPL.get(a[2] or "2", FONT_TSPL["2"])
            try:
                xmul, ymul = int(a[4] or 1), int(a[5] or 1)
            except ValueError:
                xmul, ymul = 1, 1
            blok_saat_ini.append("^FO%s,%s^A0%s,%d,%d^FD%s^FS" % (
                a[0], a[1], ROT_ZPL.get(a[3] or "0", "N"),
                fh * ymul, fw * xmul, _esc_fd(a[6])))
        elif cmd == "BARCODE":
            a = _pecah_argumen(rest)
            if len(a) < 9:
                continue
            huruf = BAR_ZPL.get((a[2] or "128").upper(), "C")
            try:
                tinggi = max(1, int(a[3]))
            except ValueError:
                tinggi = 40
            hri = "Y" if a[4] == "1" else "N"
            blok_saat_ini.append("^FO%s,%s^B%s%s,%d,%s,N,N^FD%s^FS" % (
                a[0], a[1], huruf, ROT_ZPL.get(a[5] or "0", "N"),
                tinggi, hri, _esc_fd(a[8])))
        elif cmd == "QRCODE":
            a = _pecah_argumen(rest)
            if len(a) < 7:
                continue
            try:
                mag = max(1, min(10, int(a[3] or 2)))
            except ValueError:
                mag = 2
            ecc = (a[2] or "M").upper()[:1]
            if ecc not in "HQML":
                ecc = "M"
            blok_saat_ini.append("^FO%s,%s^BQN,2,%d,%s^FDQA,%s^FS" % (
                a[0], a[1], mag, ecc, _esc_fd(a[6])))
        elif cmd == "BAR":
            a = _pecah_argumen(rest)
            if len(a) < 4:
                continue
            blok_saat_ini.append("^FO%s,%s^GB%s,%s,%s^FS" % (a[0], a[1], a[2], a[3], a[3]))
        elif cmd == "BOX":
            a = _pecah_argumen(rest)
            if len(a) < 5:
                continue
            try:
                x1, y1, x2, y2 = (int(a[0]), int(a[1]), int(a[2]), int(a[3]))
                w, h = max(1, x2 - x1), max(1, y2 - y1)
            except ValueError:
                continue
            blok_saat_ini.append("^FO%d,%d^GB%d,%d,%s^FS" % (x1, y1, w, h, a[4]))
        elif cmd == "BITMAP":
            a = _pecah_argumen(rest)
            if len(a) < 6:
                continue
            try:
                wb, hh = int(a[2]), int(a[3])
                mentah = bytes.fromhex(a[5])
            except ValueError:
                continue
            perlu = wb * hh
            if len(mentah) < perlu:
                continue
            balik = bytes(c ^ 0xFF for c in mentah[:perlu])
            blok_saat_ini.append("^FO%s,%s^GFA,%d,%d,%d,%s^FS" % (
                a[0], a[1], perlu, perlu, wb, balik.hex().upper()))
        # PRINT / lainnya: tiap blok = 1 label (^PQ1), tak perlu aksi.
    tutup_blok()
    if not ketemu_tspl:
        return data
    return ("\r\n".join(hasil) + "\r\n").encode("utf-8")


def selftest():
    ok = True

    def cek(nama, syarat):
        global ok
        print(("OK   " if syarat else "GAGAL") + " " + nama)
        if not syarat:
            ok = False

    tspl = (b'SIZE 105 mm,19 mm\r\nGAP 3 mm,0 mm\r\nDIRECTION 1\r\n'
            b'DENSITY 8\r\nSPEED 3\r\nCLS\r\n'
            b'TEXT 8,8,"1",0,1,1,"Lcd"\r\n'
            b'QRCODE 101,40,M,3,A,0,"BPLT-1"\r\n'
            b'BARCODE 8,60,"128",48,1,0,1,2,"1234"\r\n'
            b'BAR 8,120,100,2\r\nBOX 8,8,200,140,1\r\n'
            b'PRINT 1,1\r\n')
    z = tspl_ke_zpl(tspl).decode("utf-8")
    cek("header ^XA/^XZ", z.startswith("^XA") and z.strip().endswith("^XZ"))
    cek("^PW840", "^PW840" in z)
    cek("^LL = tinggi+gap (152+24)", "^LL176" in z)
    cek("media gap ^MNN", "^MNN" in z)
    cek("TEXT -> ^A0 (h,w dot)", "^FO8,8^A0N,20,12^FDLcd^FS" in z)
    cek("QR -> ^BQ", "^FO101,40^BQN,2,3,M^FDQA,BPLT-1^FS" in z)
    cek("BARCODE128 -> ^BC", "^FO8,60^BCN,48,Y,N,N^FD1234^FS" in z)
    cek("BAR -> ^GB", "^FO8,120^GB100,2,2^FS" in z)
    cek("BOX -> ^GB", "^FO8,8^GB192,132,1^FS" in z)
    cek("satu label ^PQ1", z.count("^PQ1") == 1)
    bmp = tspl_ke_zpl(b'CLS\r\nBITMAP 0,0,1,1,0,"00"\r\nPRINT 1,1\r\n').decode("utf-8")
    cek("BITMAP bit dibalik (00->FF)", "^GFA,1,1,1,FF" in bmp)
    zpl = b"^XA\r\n^FO1,1^A0N,20,20^FDHI^FS\r\n^XZ\r\n"
    cek("input ZPL diteruskan utuh", tspl_ke_zpl(zpl) == zpl)
    cek("input acak diteruskan utuh", tspl_ke_zpl(b"HELLO") == b"HELLO")
    print("\n%s" % ("ZPL-SELFTEST LULUS [OK]" if ok else "ZPL-SELFTEST GAGAL [FAIL]"))
    return 0 if ok else 1


if __name__ == "__main__":
    import sys
    sys.exit(selftest())
