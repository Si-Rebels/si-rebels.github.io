#!/bin/bash
# Free audio regression: URL as $1.
# Part A: demo recording. Standard voice words and distance words must be heard, and the page log must show >=5 real clip plays.
# Part B: clip audibility. The real clips are played one by one through the page's own Audio path into a fresh recording;
#         Whisper must hear >=3 of the 4 expected clip words. (Short 0.5 s clips inside a running demo transcript are not
#         reliably transcribed, so the old "clip words" check on the demo transcript failed on every page.)
set -e; cd "$(dirname "$0")"; URL=${1:-https://si-rebels.github.io/t/sn-4f9k2q7xw/v7.html}
pip install -q faster-whisper==1.2.1 av==17.1.0 piper-tts==1.8.0; npm i --silent puppeteer-core
export PATH=$PATH:~/.local/bin PULSE_SINK=rec
python3 -m piper.download_voices en_GB-alan-medium --download-dir voice >/dev/null
python3 tts_server.py & S=$!
pulseaudio --start --exit-idle-time=-1; pactl load-module module-null-sink sink_name=rec >/dev/null; pactl set-default-sink rec
parecord -d rec.monitor --file-format=wav rec.wav & R=$!
sleep 6; xvfb-run -a node run1.js "$URL" demo 60 || true
sleep 2; kill $R; sleep 1
python3 tr.py rec.wav | tee transcript.txt
ffmpeg -i rec.wav -af volumedetect -f null - 2>&1 | grep max_volume
# Part B
parecord -d rec.monitor --file-format=wav cc.wav & R=$!
sleep 2; xvfb-run -a node clipcheck.js "$URL" || true
sleep 3; kill $R $S; sleep 1
python3 tr.py cc.wav | tee cc_transcript.txt
python3 - <<'P'
import re,json
t=open('transcript.txt').read().lower(); c=open('cc_transcript.txt').read().lower()
r=json.load(open('run1.json')); clips=[i for i in r['instr'] if i.get('t')=='clip']
need={'standard voice words':r'second exit|take the','distance words':r'(\d+|one|four).*(km|m\b)|metres'}
bad=[k for k,v in need.items() if not re.search(v,t)]
if len(clips)<5: bad.append('page played <5 clips in 60 s ('+str(len(clips))+')')
words=['turn right','second exit','continue','keep left']
heard=[w for w in words if w in c]
if len(heard)<3: bad.append('clip audibility: heard only '+str(heard))
print('SUMMARY demo words:',{k:bool(re.search(v,t)) for k,v in need.items()},'clip plays logged',len(clips),'isolated clip words heard',heard)
print('FAIL missing:',bad) if bad else print('PASS')
raise SystemExit(1 if bad else 0)
P
