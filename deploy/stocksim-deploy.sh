#!/usr/bin/env bash
# Installed on the Droplet and invoked by the restricted deployment SSH key.
set -euo pipefail
export PATH=/opt/stocksim/node/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
umask 077

base=/opt/stocksim
mkdir -p "$base/releases"
work=$(mktemp -d "$base/releases/.incoming.XXXXXXXX")
previous=$(readlink -f "$base/current")
switched=0
cleanup() {
  status=$?
  if [ "$status" -ne 0 ] && [ "$switched" -eq 1 ]; then
    ln -sfn "$previous" "$base/current.rollback"
    mv -Tf "$base/current.rollback" "$base/current"
    systemctl restart stocksim || true
  fi
  rm -rf "$work"
  exit "$status"
}
trap cleanup EXIT

# Limit the upload, then accept only regular files and directories in expected paths.
ulimit -f 204800
cat > "$work/release.tar.gz"
mkdir "$work/app"
python3 - "$work/release.tar.gz" "$work/app" <<'PY'
import sys, tarfile
from pathlib import PurePosixPath
archive, target = sys.argv[1:]
with tarfile.open(archive, 'r:gz') as tar:
    members = tar.getmembers()
    if len(members) > 10000 or sum(m.size for m in members) > 100_000_000:
        raise SystemExit('Release archive is too large')
    for member in members:
        path = PurePosixPath(member.name)
        if path.is_absolute() or '..' in path.parts or not (member.isfile() or member.isdir()):
            raise SystemExit('Unsafe release archive')
        if path.parts[0] not in ('back-end', 'front-end', 'revision'):
            raise SystemExit('Unexpected release archive path')
    tar.extractall(target, filter='data')
PY
revision=$(cat "$work/app/revision")
[[ "$revision" =~ ^[a-f0-9]{40}$ ]] || { echo 'Invalid revision'; exit 1; }
latest=$(git ls-remote https://github.com/agile-students-fall2026/generic-mern-stack-project-StockSim.git refs/heads/master | cut -f1)
[ "$revision" = "$latest" ] || { echo 'This release is no longer the latest master'; exit 1; }
cd "$work/app/back-end"
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
[ -f "$work/app/front-end/dist/index.html" ]
release="$base/releases/$revision"
[ ! -e "$release" ] || release="$base/releases/$revision-$(date +%s)"
mv "$work/app" "$release"
chmod -R a+rX "$release"
chown stocksim:stocksim "$release/back-end"
ln -sfn "$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
switched=1
systemctl restart stocksim
for attempt in $(seq 1 20); do
  if curl --fail --silent --max-time 2 http://127.0.0.1:3001/api/health >/dev/null; then
    switched=0
    # Keep the active release and the previous two releases to bound disk use.
    find "$base/releases" -mindepth 1 -maxdepth 1 -type d ! -name '.*' -printf '%T@ %p\n' | sort -rn | tail -n +4 | cut -d ' ' -f 2- | while IFS= read -r old; do
      [ "$old" = "$previous" ] || [ "$old" = "$release" ] || rm -rf -- "$old"
    done
    echo "Deployed revision $revision"
    exit 0
  fi
  sleep 2
done
echo 'Health check failed; restoring previous release' >&2
exit 1
