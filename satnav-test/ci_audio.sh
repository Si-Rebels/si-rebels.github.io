#!/bin/bash
# Free audio regression: URL as $1. Fails if standard voice words or clip words are missing from the recording.
set -e; cd "$(dirname "$0")"; URL=${1:-https://si-rebels.github.io/t/sn-4f9k2q7xw/v5.html}
pip install -q faster-whisper==1.2.1 av==17.1.0 piper-tts==1.8.0; npm i --silent puppeteer-core
export PATH=$PATH:~/.local/bin PULSE_SINK=rec
python3 -m piper.download_voices en_GB-alan-medium --download-dir voice >/dev/null
python3 tts_server.py & S=$!
pulseaudio --start --exit-idle-time=-1; pactl load-module module-null-sink sink_name=rec >/dev/null; pactl set-default-sink rec
parecord -d rec.monitor --file-format=wav rec.wav & R=$!
sleep 1; xvfb-run -a node run1.js "$URL" demo 60 || true
kill $R $S; sleep 1
python3 tr.py rec.wav | tee transcript.txt
ffmpeg -i rec.wav -af volumedetect -f null - 2>&1 | grep max_volume
python3 - <<'P'
import re
t=open('transcript.txt').read().lower()
need={'standard voice words':r'second exit|take the','clip words':r'continue','distance words':r'(\d+|one|four).*(km|m\b)|metres'}
bad=[k for k,v in need.items() if not re.search(v,t)]
print('SUMMARY words heard:',{k:bool(re.search(v,t)) for k,v in need.items()},'transcript chars',len(t))
print('FAIL missing:',bad) if bad else print('PASS')
raise SystemExit(1 if bad else 0)
P
