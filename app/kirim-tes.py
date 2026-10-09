#!/usr/bin/env python3
"""Kirim tes 1 label TSPL ke BP-TR110 via bridge lokal (stdlib saja).
Pakai: python kirim-tes.py  (pastikan bridge.py jalan)
"""
import base64
import json
import urllib.request

BRIDGE = "http://127.0.0.1:8790"
PRINTER = "BP-TR110(ZPL)"
TSPL = (
    "SIZE 105 mm,19 mm\r\nGAP 3 mm,0 mm\r\nDIRECTION 1\r\n"
    "DENSITY 8\r\nSPEED 3\r\nCLS\r\n"
    'TEXT 12,12,"2",0,1,1,"TES2"\r\nPRINT 1,1\r\n'
)

req = urllib.request.Request(
    BRIDGE + "/print",
    data=json.dumps({
        "mode": "spool", "printer": PRINTER,
        "data_b64": base64.b64encode(TSPL.encode("utf-8")).decode(),
    }).encode("utf-8"),
    headers={"content-type": "application/json"},
)
print(json.loads(urllib.request.urlopen(req, timeout=15).read().decode("utf-8")))
