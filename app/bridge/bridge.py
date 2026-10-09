#!/usr/bin/env python3
"""Jembatan cetak lokal CetakLabel — mengirim byte TSPL mentah ke printer thermal.

Jalankan:
    python3 bridge.py                # server di http://127.0.0.1:8790
    python3 bridge.py --port 9000    # ganti port
    python3 bridge.py --host 0.0.0.0 # izinkan diakses device lain (mis. iPad → bridge di PC)
    python3 bridge.py --selftest     # uji mandiri tanpa printer asli

Jalur (mode):
    spool  — Windows: driver printer + StartDocPrinter RAW  (butuh pywin32: pip install pywin32)
             Linux/macOS: lp -d <printer> -o raw  (CUPS)
    tcp    — langsung ke printer LAN/mDNS, port 9100 (mis. BP-TR110 lewat jaringan)
    file   — tulis .prn ke disk (uji/debug, tanpa printer)

API (JSON):
    GET  /status            {ok, versi, os, mode, printers:[{nama, backend, default}]}
    GET  /printers          sama
    POST /print             {mode, printer?, host?, port?, data_b64}
                            -> {ok, job_id, byte, backend, detail?}
    GET  /job/<id>          status job terakhir

Catatan:
- Hanya stdlib. pywin32 hanya perlu di Windows untuk mengirim lewat spooler.
- Token/tidak ada data sensitif yang disimpan; isi RAM saja.
- Default hanya menerima koneksi dari loopback. Gunakan --allow-remote kalau
  diakses dari device lain (mis. iPad), tetap di jaringan lokal.
"""
import argparse
import base64
import importlib.util
import json
import os
import platform
import socket
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

VERSI = "1.1"
DEFAULT_PORT = 8790
MAX_BYTE = 20 * 1024 * 1024
JOBS = {}
JOB_LOCK = threading.Lock()
ALLOW_REMOTE = False
TERJEMAH_ZPL = False
SERVE_DIR = None

try:
    from zpl import tspl_ke_zpl  # dijalankan sebagai bridge/bridge.py
except ImportError:
    try:
        from bridge.zpl import tspl_ke_zpl  # dijalankan sebagai modul
    except ImportError:
        tspl_ke_zpl = None


# ---------------------------------------------------------------- util
def log(pesan):
    print("[%s] %s" % (time.strftime("%H:%M:%S"), pesan), flush=True)


def bytes_dari_b64(b64):
    if not isinstance(b64, str) or not b64.strip():
        raise ValueError("data_b64 kosong")
    try:
        data = base64.b64decode(b64, validate=False)
    except Exception as e:
        raise ValueError("data_b64 bukan base64 valid: %s" % e)
    if not data:
        raise ValueError("data_b64 berisi 0 byte")
    if len(data) > MAX_BYTE:
        raise ValueError("data terlalu besar: %.1f MB (maks %d MB)" % (len(data) / 1048576.0, MAX_BYTE // 1048576))
    return data


# ---------------------------------------------------------------- printer
def printer_windows():
    """Daftar printer Windows. Coba pywin32, fallback PowerShell."""
    hasil = []
    default = None
    try:
        import win32print  # type: ignore
        flags = win32print.PRINTER_ENUM_LOCAL | win32print.PRINTER_ENUM_CONNECTIONS
        try:
            default = win32print.GetDefaultPrinter()
        except Exception:
            default = None
        for p in win32print.EnumPrinters(flags):
            # EnumPrinters -> tuple (flags, deskripsi, nama, komentar)
            nama = p[2] if isinstance(p, (tuple, list)) and len(p) >= 3 else str(p)
            if nama:
                hasil.append({"nama": nama, "backend": "spooler", "default": nama == default})
    except Exception as e:
        log("pywin32 tidak tersedia (%s) — fallback PowerShell" % e)
        try:
            out = subprocess.run(
                ["powershell", "-NoProfile", "-Command", "Get-Printer | ForEach-Object { $_.Name }"],
                capture_output=True, text=True, timeout=15)
            for baris in out.stdout.splitlines():
                baris = baris.strip()
                if baris:
                    hasil.append({"nama": baris, "backend": "spooler", "default": False})
        except Exception as e2:
            log("Gagal daftar printer via PowerShell: %s" % e2)
    return hasil, default


def printer_cups():
    """Daftar printer CUPS (Linux/macOS) via lpstat."""
    hasil, default = [], None
    try:
        out = subprocess.run(["lpstat", "-p", "-d"], capture_output=True, text=True, timeout=15)
        teks = (out.stdout or "") + (out.stderr or "")
        for baris in teks.splitlines():
            baris = baris.strip()
            if baris.startswith("printer "):
                hasil.append({"nama": baris.split()[1], "backend": "cups", "default": False})
            elif baris.startswith("default printer:"):
                default = baris.split(":", 1)[1].strip()
        for p in hasil:
            if p["nama"] == default:
                p["default"] = True
    except Exception as e:
        log("lpstat gagal: %s" % e)
    return hasil, default


def kumpulkan_printer():
    os_ = platform.system()
    if os_ == "Windows":
        printers, default = printer_windows()
    else:
        printers, default = printer_cups()
    return {
        "ok": True,
        "versi": VERSI,
        "os": os_,
        "py": platform.python_version(),
        "printers": printers,
        "default": default,
        "bisa_spool": bool(importlib.util.find_spec("win32print")) if os_ == "Windows" else bool(__import__("shutil").which("lp")),
    }


# ---------------------------------------------------------------- kirim
def kirim_spool(data, printer):
    return _spool_windows(data, printer, "RAW")


def kirim_gambar(data, printer, w_mm=None, h_mm=None):
    """Kirim PNG ke driver printer lewat GDI (biar driver yang render; layout
    persis 'Cetak via driver'). Butuh PIL (Image, ImageWin) + pywin32.
    w_mm/h_mm = ukuran label fisik; kalau diisi, PNG digambar 1:1 mm (bukan
    di-stretch ke seluruh area cetak) supaya posisi & skala sesuai desain."""
    if platform.system() != "Windows":
        raise RuntimeError("mode gambar (driver) hanya didukung di Windows")
    try:
        import win32ui
        import win32con
        from PIL import Image, ImageWin
        import io as _io
    except ImportError as e:
        raise RuntimeError("butuh PIL + pywin32 untuk mode gambar: %s" % e)
    nama = printer
    if not nama:
        _, default = printer_windows()
        nama = default
    if not nama:
        raise RuntimeError("nama printer Kosong (isilah atau pasang default printer)")
    img = Image.open(_io.BytesIO(data))
    if img.mode != "RGB":
        img = img.convert("RGB")
    hdc = win32ui.CreateDC()
    hdc.CreatePrinterDC(nama)
    hdc.StartDoc("CetakLabel")
    hdc.StartPage()
    if w_mm and h_mm:
        dpi_x = hdc.GetDeviceCaps(win32con.LOGPIXELSX)
        dpi_y = hdc.GetDeviceCaps(win32con.LOGPIXELSY)
        w = max(1, int(round(float(w_mm) / 25.4 * dpi_x)))
        h = max(1, int(round(float(h_mm) / 25.4 * dpi_y)))
    else:
        w, h = img.width, img.height
    dib = ImageWin.Dib(img)
    dib.draw(hdc.GetHandleOutput(), (0, 0, w, h))
    hdc.EndPage()
    hdc.EndDoc()
    hdc.DeleteDC()
    return {"backend": "driver-gdi", "printer": nama, "w": w, "h": h}


def _spool_windows(data, printer, datatype):
    if platform.system() == "Windows":
        try:
            import win32print  # type: ignore
        except ImportError:
            raise RuntimeError("pywin32 belum ada di Windows — jalankan: pip install pywin32")
        nama = printer
        if not nama:
            _, default = printer_windows()
            nama = default
        if not nama:
            raise RuntimeError("nama printer Kosong (isilah atau pasang default printer)")
        h = win32print.OpenPrinter(nama)
        try:
            jenis = datatype or "RAW"  # datatype None+PNG -> driver GDI render (JPEG/PNG)
            job = win32print.StartDocPrinter(h, 1, ("CetakLabel", None, jenis))
            win32print.StartPagePrinter(h)
            win32print.WritePrinter(h, data)
            win32print.EndPagePrinter(h)
            win32print.EndDocPrinter(h)
        finally:
            win32print.ClosePrinter(h)
        return {"backend": "spooler" + ("-raw" if datatype else "-driver"), "printer": nama, "job_id": str(job)}
    # CUPS
    if not printer:
        raise RuntimeError("nama printer Kosong")
    nama = printer.split()[0]
    if not __import__("shutil").which("lp"):
        raise RuntimeError("perintah 'lp' tidak ditemukan (cups-client belum terpasang)")
    opsi = ["lp", "-d", nama] + (["-o", "raw"] if datatype else [])
    p = subprocess.run(opsi, input=data, capture_output=True, timeout=60)
    if p.returncode != 0:
        raise RuntimeError("lp gagal: %s" % (p.stderr.decode("utf-8", "ignore")[:300] or p.returncode))
    return {"backend": "cups-raw", "printer": nama}


def kirim_tcp(data, host, port=9100):
    if not host:
        raise RuntimeError("IP printer kosong")
    port = int(port or 9100)
    t0 = time.time()
    s = socket.create_connection((host, port), timeout=10)
    try:
        s.sendall(data)
        try:
            s.shutdown(socket.SHUT_WR)
        except OSError:
            pass
    finally:
        s.close()
    return {"backend": "tcp", "host": host, "port": port, "ms": int((time.time() - t0) * 1000)}


def kirim_file(data, path=None):
    path = path or os.path.join(tempfile.gettempdir(), "cetaklabel-%s.prn" % uuid.uuid4().hex[:8])
    with open(path, "wb") as f:
        f.write(data)
    return {"backend": "file", "path": path}


# ---------------------------------------------------------------- HTTP
class Handler(BaseHTTPRequestHandler):
    server_version = "CetakLabelBridge/" + VERSI

    def log_message(self, fmt, *args):  # biarkan log_entry yang menulis
        pass

    def log_entry(self, pesan):
        log("%s %s" % (self.command, pesan))

    # --- CORS (termasuk Private Network Access untuk Chrome) ---
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "content-type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Max-Age", "600")

    def _json(self, kode, obj):
        badan = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(kode)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(badan)))
        self._cors()
        self.end_headers()
        self.wfile.write(badan)

    def _remote_ok(self):
        if ALLOW_REMOTE:
            return True
        ip = self.client_address[0]
        return ip.startswith("127.") or ip in ("::1", "localhost")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        jalur = self.path.split("?")[0]
        if not self._remote_ok():
            return self._json(403, {"ok": False, "error": "hanya menerima koneksi lokal (jalankan --allow-remote bila perlu)"})
        if jalur == "/status" or jalur == "/printers":
            return self._json(200, kumpulkan_printer())
        if jalur.startswith("/job/"):
            jid = jalur.rsplit("/", 1)[-1]
            with JOB_LOCK:
                job = JOBS.get(jid)
            if not job:
                return self._json(404, {"ok": False, "error": "job tidak ditemukan", "job_id": jid})
            return self._json(200, {"ok": True, "job": job})
        # Sisa jalur = file statis aplikasi web (kalau --serve dipakai).
        if self._static(jalur):
            return
        return self._json(404, {"ok": False, "error": "endpoint tidak dikenal: %s" % jalur})

    def _static(self, jalur):
        """Sajikan file app/ (index.html, js/, lib/, css). True bila ditangani."""
        if not SERVE_DIR:
            if jalur == "/":
                return self._json(200, kumpulkan_printer())  # tanpa --serve, / = status
            return False
        peta = {"/": "index.html"}
        rel = peta.get(jalur, jalur.lstrip("/"))
        rel = rel.replace("/", os.sep)
        dasar = os.path.abspath(SERVE_DIR)
        target = os.path.abspath(os.path.join(dasar, rel))
        if not target.startswith(dasar) or not os.path.isfile(target):
            return False
        tipe = {
            ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
            ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
            ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
            ".woff": "font/woff", ".woff2": "font/woff2", ".map": "application/json",
        }.get(os.path.splitext(target)[1].lower(), "application/octet-stream")
        with open(target, "rb") as f:
            badan = f.read()
        try:
            self.send_response(200)
            self.send_header("Content-Type", tipe)
            self.send_header("Content-Length", str(len(badan)))
            self.send_header("Cache-Control", "no-store")
            self._cors()
            self.end_headers()
            self.wfile.write(badan)
        except (BrokenPipeError, ConnectionResetError):
            pass
        return True

    def do_POST(self):
        if not self._remote_ok():
            return self._json(403, {"ok": False, "error": "hanya menerima koneksi lokal"})
        if self.path.split("?")[0] != "/print":
            return self._json(404, {"ok": False, "error": "endpoint tidak dikenal"})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n <= 0:
                raise ValueError("body kosong")
            req = json.loads(self.rfile.read(n).decode("utf-8"))
            mode = (req.get("mode") or "spool").lower()
            data = bytes_dari_b64(req.get("data_b64"))
            # mode "gambar" = PNG -> jangan diterjemah; kirim ke driver lewat GDI.
            if mode == "gambar":
                pass
            elif TERJEMAH_ZPL and data.lstrip()[:4].upper() != b"^XA":
                try:
                    z = tspl_ke_zpl(data)
                    if z != data:
                        data = z
                        req["_translate"] = "tspl->zpl"
                except Exception as e:
                    log("translate ZPL gagal (%s) — kirim mentah" % e)
            jid = uuid.uuid4().hex[:10]
            if mode == "spool":
                detail = kirim_spool(data, req.get("printer"))
            elif mode == "gambar":
                detail = kirim_gambar(data, req.get("printer"), req.get("w_mm"), req.get("h_mm"))
            elif mode == "tcp":
                detail = kirim_tcp(data, req.get("host"), req.get("port") or 9100)
            elif mode == "file":
                detail = kirim_file(data, req.get("path"))
            else:
                return self._json(400, {"ok": False, "error": "mode tidak dikenal: %s" % mode})
            job = {"job_id": jid, "mode": mode, "byte": len(data), "waktu": time.strftime("%Y-%m-%d %H:%M:%S"), "detail": detail}
            if req.get("_translate"):
                job["translate"] = req.get("_translate")
            with JOB_LOCK:
                JOBS[jid] = job
                for k in list(JOBS.keys())[:-20]:
                    JOBS.pop(k, None)
            self.log_entry("/print mode=%s byte=%d -> %s" % (mode, len(data), detail.get("backend")))
            return self._json(200, {"ok": True, **job})
        except Exception as e:
            self.log_entry("/print GAGAL: %s" % e)
            return self._json(400, {"ok": False, "error": str(e)})


# ---------------------------------------------------------------- selftest
def selftest():
    ok = True
    data = b'SIZE 40 mm,30 mm\r\nGAP 3 mm,0 mm\r\nCLS\r\nTEXT 12,12,"2",0,1,1,"TES"\r\nPRINT 1,1\r\n'

    st = kumpulkan_printer()
    print("1) status: os=%s py=%s printer=%d bisa_spool=%s" % (st["os"], st["py"], len(st["printers"]), st["bisa_spool"]))

    # file
    try:
        d = kirim_file(data, os.path.join(tempfile.gettempdir(), "cetaklabel-selftest.prn"))
        sama = open(d["path"], "rb").read() == data
        print("2) mode=file: %s (%d byte, cocok=%s)" % ("OK" if sama else "GAGAL", d and len(data), sama))
        ok = ok and sama
    except Exception as e:
        print("2) mode=file GAGAL: %s" % e); ok = False

    # tcp ke printer palsu
    try:
        terima = {}

        def server():
            s = socket.socket()
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            s.bind(("127.0.0.1", 0))
            s.listen(1)
            terima["port"] = s.getsockname()[1]
            c, _ = s.accept()
            buf = b""
            while True:
                bagian = c.recv(4096)
                if not bagian:
                    break
                buf += bagian
            terima["data"] = buf
            c.close(); s.close()

        t = threading.Thread(target=server, daemon=True)
        t.start()
        while "port" not in terima:
            time.sleep(0.02)
        d = kirim_tcp(data, "127.0.0.1", terima["port"])
        t.join(timeout=5)
        sama = terima.get("data") == data
        print("3) mode=tcp ke printer palsu port %s: %s (%d byte, cocok=%s)" % (d["port"], "OK" if sama else "GAGAL", len(data), sama))
        ok = ok and sama
    except Exception as e:
        print("3) mode=tcp GAGAL: %s" % e); ok = False

    # tcp ke host yang tidak ada -> harus error rapi
    try:
        kirim_tcp(data, "127.0.0.1", 1)
        print("4) tcp ke port tertutup: GAGAL (tidak error)")
        ok = False
    except Exception as e:
        print("4) tcp ke port tertutup: OK (error rapi: %s)" % str(e)[:60])

    print("\n%s" % ("SELFTEST LULUS [OK]" if ok else "SELFTEST GAGAL [FAIL]"))
    return 0 if ok else 1


# ---------------------------------------------------------------- main
def _dir_app_default():
    """Tebak folder app: (a) exe/onefile PyInstaller -> folder _MEIPASS/app,
    (b) bridge/bridge.py -> folder induk (../)."""
    kand = []
    if getattr(sys, "frozen", False):
        dasar = getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
        kand.append(os.path.join(dasar, "app"))
        kand.append(dasar)
    here = os.path.dirname(os.path.abspath(__file__))
    kand.append(os.path.abspath(os.path.join(here, "..")))  # bridge/../ = app/
    for k in kand:
        if os.path.isfile(os.path.join(k, "index.html")):
            return k
    return None


def main():
    global ALLOW_REMOTE, TERJEMAH_ZPL, SERVE_DIR
    ap = argparse.ArgumentParser(description="Jembatan cetak CetakLabel")
    ap.add_argument("--port", type=int, default=DEFAULT_PORT)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--allow-remote", action="store_true", help="terima koneksi device lain (butuh --host 0.0.0.0)")
    ap.add_argument("--zpl", action="store_true", help="terjemahkan TSPL->ZPL sebelum kirim (printer mode ZPL)")
    ap.add_argument("--serve", metavar="DIR", nargs="?", const="__auto__", help="sajikan folder app (index.html) di alamat jembatan")
    ap.add_argument("--buka", action="store_true", help="buka aplikasi di browser setelah server siap")
    ap.add_argument("--selftest", action="store_true")
    args = ap.parse_args()

    if args.selftest:
        return selftest()

    ALLOW_REMOTE = args.allow_remote
    TERJEMAH_ZPL = args.zpl
    if TERJEMAH_ZPL and tspl_ke_zpl is None:
        print("PERINGATAN: zpl.py tak termuat — mode --zpl nonaktif (kirim mentah)")
        TERJEMAH_ZPL = False

    SERVE_DIR = _dir_app_default() if args.serve is None else (
        _dir_app_default() if args.serve == "__auto__" else args.serve)
    if args.serve is not None and not SERVE_DIR:
        log("PERINGATAN: folder app tak ditemukan untuk --serve")
    if SERVE_DIR:
        log("Menyajikan aplikasi dari: %s" % SERVE_DIR)
    else:
        log("PERINGATAN: folder app (index.html) tak ditemukan — mode aplikasi nonaktif (--serve DIR untuk menunjuk manual)")

    srv = ThreadingHTTPServer((args.host, args.port), Handler)
    alamat = "http://%s:%d" % ("127.0.0.1" if args.host in ("0.0.0.0", "") else args.host, args.port)
    log("CetakLabel Bridge v%s siap di %s  (os=%s%s)" % (VERSI, alamat, platform.system(), ", translate TSPL->ZPL" if TERJEMAH_ZPL else ""))
    log("Jalur: POST /print {mode: spool|tcp|file|gambar, data_b64}   ·   GET /status")
    if platform.system() == "Windows":
        ada = bool(importlib.util.find_spec("win32print"))
        log("pywin32 %s" % ("tersedia" if ada else "BELUM ada — spooler Windows butuh: pip install pywin32"))
    else:
        log("CUPS: %s" % ("siap (lp)" if __import__("shutil").which("lp") else "belum terpasang (cups-client)"))

    if args.buka and SERVE_DIR:
        def buka():
            time.sleep(0.8)
            try:
                import webbrowser
                webbrowser.open(alamat + "/")
            except Exception as e:
                log("gagal buka browser: %s" % e)
        threading.Thread(target=buka, daemon=True).start()

    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        log("dihentikan")
        srv.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())