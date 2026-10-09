#!/usr/bin/env python3
"""Bundel CetakLabel jadi SATU file HTML (css + js + lib di-inline).

    python3 bundle.py            -> CetakLabel-satu-file.html
    python3 bundle.py -o out.html

Hasilnya bisa dibuka langsung dari file:// — cocok dikirim ke HP/komputer lain
tanpa perlu seluruh folder.
"""
import os
import re
import sys

AKAR = os.path.dirname(os.path.abspath(__file__))
MASUK = os.path.join(AKAR, "index.html")


def baca(p):
    with open(p, "r", encoding="utf-8") as f:
        return f.read()


def main():
    keluar = "CetakLabel-satu-file.html"
    args = sys.argv[1:]
    if "-o" in args:
        keluar = args[args.index("-o") + 1]

    html = baca(MASUK)

    # --- inline CSS ---
    def ganti_css(m):
        href = m.group(1).split("?")[0]
        isi = baca(os.path.join(AKAR, href))
        return "<style>\n/* %s */\n%s\n</style>" % (href, isi)

    html = re.sub(r'<link[^>]+href="([^"]+\.css)"[^>]*>', ganti_css, html)

    # --- inline JS (urutan dokumen dipertahankan) ---
    def ganti_js(m):
        src = m.group(1).split("?")[0]   # buang ?v= (cache-busting)
        if src.startswith("http"):
            return m.group(0)  # biarkan eksternal apa adanya
        isi = baca(os.path.join(AKAR, src))
        isi = isi.replace("</script>", "<\\/script>")
        return "<script>\n/* %s */\n%s\n</script>" % (src, isi)

    html = re.sub(r'<script[^>]+src="([^"]+)"[^>]*>\s*</script>', ganti_js, html)

    with open(os.path.join(AKAR, keluar), "w", encoding="utf-8") as f:
        f.write(html)

    def ukuran(p):
        return "%.0f KB" % (os.path.getsize(p) / 1024.0)

    print("✅ %s  (%s)" % (keluar, ukuran(os.path.join(AKAR, keluar))))
    print("   inline: %d CSS, %d JS" % (html.count("<style>"), html.count("<script>")))
    # Buang isi <script>...</script> dulu — string di dalam JS bukan referensi nyata
    tanpa_js = re.sub(r'<script\b[^>]*>.*?</script>', '<script></script>', html, flags=re.S)
    tags = re.findall(r'<(?:script|link|img|iframe|source)\b[^>]*>', tanpa_js)
    sisa = []
    for tg in tags:
        for atribut in re.findall(r'(?:src|href)="([^"]*)"', tg):
            if atribut and not atribut.startswith(("data:", "#", "http")):
                sisa.append(atribut)
    if sisa:
        print("   ⚠️ masih ada referensi luar: %s" % ", ".join(sorted(set(sisa))))
    else:
        print("   ✅ tidak ada referensi luar — bisa dibuka dari file://")


if __name__ == "__main__":
    main()