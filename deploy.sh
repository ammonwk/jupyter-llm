#!/usr/bin/env bash
# ./deploy.sh ~/Documents/keys/production.pem [ubuntu@34.237.88.17]
#
# Builds it and puts it on the server, next to the other ammonkunzler.com sites. It runs under pm2 as
# "satellyte" on port 6050, with Caddy in front. The key for the free answers is in ~/satellyte.env on
# the server, which this leaves alone.
set -euo pipefail
cd "$(dirname "$0")"
key=${1:?which .pem?}
host=${2:-ubuntu@34.237.88.17}

npm ci
npm run build
tar -czf /tmp/satellyte.tgz dist server package.json
scp -i "$key" /tmp/satellyte.tgz "$host":satellyte.tgz
rm /tmp/satellyte.tgz
# The new one is all there before the old one goes away, and the old one is kept until the next time.
ssh -i "$key" "$host" bash -s <<'REMOTE'
set -euo pipefail
source ~/.nvm/nvm.sh 2>/dev/null || true
cd ~/services
rm -rf satellyte-new && mkdir satellyte-new && tar -xzf ~/satellyte.tgz -C satellyte-new && rm ~/satellyte.tgz
rm -rf satellyte-old && if [ -d satellyte ]; then mv satellyte satellyte-old; fi
mv satellyte-new satellyte
cd satellyte
pm2 delete satellyte >/dev/null 2>&1 || true
PORT=6050 pm2 start server/index.js --name satellyte --node-args="--env-file=$HOME/satellyte.env --max-old-space-size=128"
pm2 save >/dev/null
sleep 1 && curl -fsS -o /dev/null -w 'It answers with %{http_code}\n' http://localhost:6050/
REMOTE
