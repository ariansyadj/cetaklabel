#!/bin/sh
# Commit + push cepat ke GitHub.
#   sh push.sh "pesan commit"
# Butuh env GITHUB_TOKEN (isi di Settings → Environment Variables Minis).
# Token TIDAK ditulis ke command line / .git/config — hanya ke credential store
# sementara di /tmp yang langsung dihapus setelah push.
set -e
cd "$(dirname "$0")" || exit 1

CRED="/tmp/ghcred-$(id -u)"

git add -A
if [ -n "$1" ]; then
  git commit -q -m "$1" || echo "(tidak ada perubahan)"
else
  git commit -q -m "chore: update $(date '+%Y-%m-%d %H:%M')" || echo "(tidak ada perubahan)"
fi

export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=credential.helper GIT_CONFIG_VALUE_0="store --file=$CRED"
printf 'protocol=https\nhost=github.com\nusername=x-access-token\npassword=%s\n\n' "$GITHUB_TOKEN" | git credential approve
git push origin main
rm -f "$CRED"
echo "✅ pushed: $(git log --oneline -1)"
echo "   repo: https://github.com/$(git remote get-url origin | sed 's|https://github.com/||; s|\.git$||')"
