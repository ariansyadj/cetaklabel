#!/usr/bin/env python3
"""build-exe.py — bungkus bridge + aplikasi web jadi SATU file .exe (Windows).

Hasil: dist/CetakLabel.exe — klik 2x, jembatan jalan + app terbuka di browser.
Semua sudah termasuk: pywin32, PIL, folder app (index.html + js + lib + css).

Jalankan (di folder app/):
    pip install pyinstaller pywin32 pillow
    python build-exe.py
"""
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
APPDIR = HERE
ENTRY = os.path.join(HERE, "exe.py")
NAMA = "CetakLabel"


def main():
    try:
        import PyInstaller  # noqa: F401
    except ImportError:
        print("PyInstaller belum ada — jalankan: pip install pyinstaller pywin32 pillow")
        return 1

    # Salin folder app (tanpa bridge/tests, tanpa cetaklabel build) ke _bundle/app
    kerja = os.path.join(HERE, "build-exe")
    if os.path.isdir(kerja):
        shutil.rmtree(kerja)
    bundle_app = os.path.join(kerja, "app")
    os.makedirs(bundle_app)
    # Sertakan skrip bridge juga sebagai data (exe.py memuat bridge.py dari path).
    bundle_bridge = os.path.join(kerja, "bridge")
    os.makedirs(bundle_bridge)
    for f in ("bridge.py", "zpl.py"):
        shutil.copy2(os.path.join(APPDIR, "bridge", f), os.path.join(bundle_bridge, f))
    sisip = ["index.html", "style.css"]

    def salin(nama):
        s = os.path.join(APPDIR, nama)
        d = os.path.join(bundle_app, nama)
        if os.path.isdir(s):
            shutil.copytree(s, d, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        elif os.path.isfile(s):
            shutil.copy2(s, d)

    for f in sisip:
        salin(f)
    for d in ("js", "lib", "docs"):
        if os.path.isdir(os.path.join(APPDIR, d)):
            salin(d)

    sep = ";" if os.name == "nt" else ":"
    tambah_app = "%s%sapp" % (bundle_app, sep)
    tambah_bridge = "%s%sbridge" % (bundle_bridge, sep)
    args = [
        sys.executable, "-m", "PyInstaller",
        "--noconfirm", "--clean",
        "--onefile", "--name", NAMA,
        "--add-data", tambah_app,
        "--add-data", tambah_bridge,
        "--hidden-import", "win32print",
        "--hidden-import", "win32ui",
        "--hidden-import", "win32con",
        "--hidden-import", "PIL",
        "--hidden-import", "PIL.Image",
        "--hidden-import", "PIL.ImageWin",
        "--hidden-import", "uuid",
        "--hidden-import", "http.server",
        "--hidden-import", "socketserver",
        "--hidden-import", "webbrowser",
        # default: serve app + buka browser + terjemah TSPL->ZPL
        ENTRY,
    ]
    print("PyInstaller:", " ".join(args))
    r = subprocess.run(args, cwd=HERE)
    if r.returncode != 0:
        print("BUILD GAGAL (exit %d)" % r.returncode)
        return r.returncode

    exe = os.path.join(HERE, "dist", NAMA + ".exe")
    print("\nSELESAI: %s" % exe)
    print("Klik 2x file itu — jembatan + aplikasi langsung jalan.")
    return 0


if __name__ == "__main__":
    sys.exit(main())