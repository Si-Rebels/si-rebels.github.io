#!/bin/bash
# Free audio regression: URL as $1.
# Part A: demo recording. Street-name speech (Piper) and distance words must be heard, and the page log must show >=5 real clip plays.
#         Piper readiness is checked first, and the recording is retried up to 3 times if the Piper speech did not reach the sink.
# Part B: clip audibility. Real clips are played one by one through the page's own Audio path into a fresh recording, after a
#         silent warm-up so the sink is awake; retried up to 3 times; Whisper must hear >=3 of the 4 expected clip words.
set -e; cd "$(dirname "$0")"; URL=${1:-https://si-rebels.github.io/t/sn-4f9k2q7xw/v8.html}
pip install -q faster-whisper==1.2.1 av==17.1.0 piper-tts==1.8.0
# npm registry flakes from shared runner IPs (429/5xx episodes); retry, and keep errors visible (no --silent).
ok=0
for i in 1 2 3; do
  npm i puppeteer-core && { ok=1; break; }
  echo "npm i puppeteer-core failed (attempt $i), retrying after 20s"; sleep 20
done
[ "$ok" = 1 ] || { echo 'FAIL: npm i puppeteer-core kept failing (npmjs flake?)'; exit 1; }
export PATH=$PATH:~/.local/bin PULSE_SINK=rec
# Retry the voice download: the model host rate-limits (HTTP 429) now and then.
ok=0
for attempt in 1 2 3; do
  python3 -m piper.download_voices en_GB-alan-medium --download-dir voice >/dev/null && { ok=1; break; }
  echo "voice download failed (attempt $attempt), retrying after 30s"; sleep 30
done
[ "$ok" = 1 ] || { echo 'FAIL: voice model download kept failing (rate limit?)'; exit 1; }
python3 tts_server.py & S=$!
n=0
for i in $(seq 1 90); do
  n=$(curl -s -m 5 -o /tmp/warm.wav -w '%{size_download}' 'http://127.0.0.1:8765/?t=In%20two%20hundred%20metres%2C%20take%20the%20second%20exit' || echo 0)
  [ "${n:-0}" -gt 5000 ] && break
  sleep 2
done
echo "tts health: bytes=$n after $i tries"
[ "${n:-0}" -gt 5000 ] || { echo 'FAIL: tts server never became ready'; kill $S; exit 1; }
for t in 'In 15 m,' 'onto Lowther Street' 'In 1.4 km,' 'Take the exit' 'Continue'; do
  curl -s -m 20 -o /dev/null --get --data-urlencode "t=$t" http://127.0.0.1:8765/ || true
done
pulseaudio --start --exit-idle-time=-1; pactl load-module module-null-sink sink_name=rec >/dev/null; pactl set-default-sink rec
for attempt in 1 2 3; do
  parecord -d rec.monitor --file-format=wav rec.wav & R=$!
  sleep 6; xvfb-run -a node run1.js "$URL" demo 60 || true
  sleep 2; kill $R; sleep 1
  python3 tr.py rec.wav | tee transcript.txt
  ffmpeg -i rec.wav -af volumedetect -f null - 2>&1 | grep max_volume || true
  if grep -qiE 'lowther|lother|georgian|bridgewater|street|road|bridge|metres|km|[0-9]+ ?m\b' transcript.txt; then break; fi
  echo "attempt $attempt: no standard voice words in recording, retrying"
done
# Part B (with sink wake-up, and up to 3 attempts until >=3 clip words are heard)
pactl unload-module module-suspend-on-idle 2>/dev/null || true
pactl suspend-sink rec 0 2>/dev/null || true
for attempt in 1 2 3; do
  parecord -d rec.monitor --file-format=wav cc.wav & R=$!
  sleep 2; xvfb-run -a node clipcheck.js "$URL" || true
  sleep 3; kill $R; sleep 1
  python3 tr.py cc.wav | tee cc_transcript.txt
  n=0; for w in 'right' 'second exit' 'continue' 'keep left'; do grep -qi "$w" cc_transcript.txt && n=$((n+1)); done
  [ $n -ge 3 ] && break
  echo "attempt $attempt: only $n clip words heard, retrying"
done
kill $S 2>/dev/null || true
python3 - <<'P'
import re,json
t=open('transcript.txt').read().lower(); c=open('cc_transcript.txt').read().lower()
r=json.load(open('run1.json')); clips=[i for i in r['instr'] if i.get('t')=='clip']
need={'standard voice words (street names and lead-ins)':r'lowther|lother|georgian|bridgewater|street|road|bridge|\bway\b','distance words':r'(\d+|one|four).*(km|m\b)|metres'}
bad=[k for k,v in need.items() if not re.search(v,t)]
if len(clips)<5: bad.append('page played <5 clips in 60 s ('+str(len(clips))+')')
words=['right','second exit','continue','keep left']
heard=[w for w in words if w in c]
if len(heard)<3: bad.append('clip audibility: heard only '+str(heard))
print('SUMMARY demo words:',{k:bool(re.search(v,t)) for k,v in need.items()},'clip plays logged',len(clips),'isolated clip words heard',heard)
print('FAIL missing:',bad) if bad else print('PASS')
raise SystemExit(1 if bad else 0)
P
