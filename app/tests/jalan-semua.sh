#!/bin/sh
# Jalankan semua unit test. Exit 1 kalau ada yang gagal.
cd "$(dirname "$0")/.." || exit 1
gagal=0
for f in tests/*.test.js; do
  node "$f" || gagal=1
done
echo ""
if [ "$gagal" -eq 0 ]; then
  echo "✅ SEMUA TEST LULUS"
else
  echo "❌ ADA TEST GAGAL"
fi
exit $gagal
