#!/usr/bin/env bash
# Installed on the Droplet and invoked by the restricted deployment SSH key.
set -euo pipefail
export PATH=/opt/stocksim/node/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
umask 077
exec 9>/run/lock/stocksim-deploy.lock
flock -n 9 || { echo "Another deployment is running" >&2; exit 1; }

base=/opt/stocksim
mkdir -p "$base/releases"
work=$(mktemp -d "$base/releases/.incoming.XXXXXXXX")
previous=$(readlink -f "$base/current")
switched=0
candidate=
old_port=
cleanup() {
  status=$?
  if [ "$status" -ne 0 ] && [ "$switched" -eq 1 ]; then
    ln -sfn "$previous" "$base/current.rollback"
    mv -Tf "$base/current.rollback" "$base/current"
    if [ -n "$old_port" ]; then
      sed -i "s|reverse_proxy 127.0.0.1:[0-9]*|reverse_proxy 127.0.0.1:$old_port|" /etc/caddy/Caddyfile
      systemctl reload caddy || true
    fi
  fi
  if [ "$status" -ne 0 ] && [ -n "$candidate" ]; then docker rm -f "$candidate" >/dev/null 2>&1 || true; fi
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
# The installed Dockerfile supports releases packaged by the previous workflow too.
[ -f "$work/app/back-end/Dockerfile" ] || cp /etc/stocksim/Dockerfile "$work/app/back-end/Dockerfile"
[ -f "$work/app/front-end/dist/index.html" ]
docker build -t "stocksim-api:$revision" "$work/app/back-end"

# Docker env files do not strip quotes; parse the systemd environment first.
node --env-file=/etc/stocksim/backend.env --input-type=module -e '
const keys = ["MONGODB_URI", "ALPACA_API_KEY", "ALPACA_API_SECRET", "FMP_API_KEY", "MAIL_PROVIDER", "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "MAIL_FROM", "NODE_ENV", "PORT", "FRONTEND_ORIGIN", "JWT_SECRET"]
for (const key of keys) {
  const value = process.env[key]
  if (value?.includes("\n") || value?.includes("\r")) throw Error("Invalid environment value")
  if (value !== undefined) console.log(`${key}=${value}`)
}' > /etc/stocksim/docker.env.next
chmod 600 /etc/stocksim/docker.env.next
mv -f /etc/stocksim/docker.env.next /etc/stocksim/docker.env

old_port=$(sed -n 's/^[[:space:]]*reverse_proxy 127\.0\.0\.1:\([0-9]*\).*/\1/p' /etc/caddy/Caddyfile)
case "$old_port" in
  3001|3029) new_port=3028 ;;
  3028) new_port=3029 ;;
  *) echo 'Unexpected proxy configuration' >&2; exit 1 ;;
esac
candidate="stocksim-api-${revision:0:12}-$(date +%s)"
docker run -d --name "$candidate" --restart unless-stopped --env-file /etc/stocksim/docker.env -p "127.0.0.1:$new_port:3001" "stocksim-api:$revision" >/dev/null
healthy=0
for attempt in $(seq 1 30); do
  if curl --fail --silent --max-time 2 "http://127.0.0.1:$new_port/api/health" >/dev/null; then healthy=1; break; fi
  sleep 2
done
[ "$healthy" -eq 1 ] || { echo 'Candidate container failed its health check' >&2; exit 1; }
release="$base/releases/$revision"
[ ! -e "$release" ] || release="$base/releases/$revision-$(date +%s)"
mv "$work/app" "$release"
chmod -R a+rX "$release"
ln -sfn "$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
switched=1
sed -i "s|reverse_proxy 127.0.0.1:[0-9]*|reverse_proxy 127.0.0.1:$new_port|" /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1
systemctl reload caddy
if curl --fail --silent --max-time 10 --resolve 162-243-219-9.sslip.io:443:127.0.0.1 https://162-243-219-9.sslip.io/api/health >/dev/null; then
    switched=0
    # Once the container is serving traffic, retire the direct Node service.
    systemctl disable --now stocksim >/dev/null 2>&1 || true
    docker ps -a --format '{{.Names}}' | while IFS= read -r old_container; do
      case "$old_container" in stocksim-api-*) [ "$old_container" = "$candidate" ] || docker rm -f "$old_container" >/dev/null ;; esac
    done
    # Keep the active release and the previous two releases to bound disk use.
    find "$base/releases" -mindepth 1 -maxdepth 1 -type d ! -name '.*' -printf '%T@ %p\n' | sort -rn | tail -n +4 | cut -d ' ' -f 2- | while IFS= read -r old; do
      [ "$old" = "$previous" ] || [ "$old" = "$release" ] || rm -rf -- "$old"
    done
    echo "Deployed revision $revision"
    exit 0
fi
echo 'Public health check failed; restoring previous release' >&2
exit 1
