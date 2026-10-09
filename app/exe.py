#!/usr/bin/env python3
"""exe.py — titik masuk .exe CetakLabel (all-in-one).

Tanpa argumen: jalankan jembatan + sajikan aplikasi + buka browser + mode ZPL.
Argumen lain diteruskan ke bridge.main() (mis. --port 9000, --allow-remote).
"""
import importlib.util
import os
import sys


def _cari_bridge_py():
    kandidat = []
    if getattr(sys, "frozen", False):
        dasar = getattr(sys, "_MEIPASS", os.path.dirname(sys.executable))
        kandidat.append(os.path.join(dasar, "bridge", "bridge.py"))
    here = os.path.dirname(os.path.abspath(__file__))
    kandidat.append(os.path.join(here, "bridge", "bridge.py"))
    for k in kandidat:
        if os.path.isfile(k):
            return k
    return kandidat[0]


_bridge_path = _cari_bridge_py()
_bridge_dir = os.path.dirname(_bridge_path)
sys.path.insert(0, _bridge_dir)
_spec = importlib.util.spec_from_file_location("cl_bridge", _bridge_path)
bridge = importlib.util.module_from_spec(_spec)
sys.modules["cl_bridge"] = bridge
_spec.loader.exec_module(bridge)


def main():
    argv = sys.argv[1:]
    if not argv:
        argv = ["--serve", "--buka", "--zpl"]
    sys.argv = [sys.argv[0]] + argv
    return bridge.main()


if __name__ == "__main__":
    sys.exit(main())