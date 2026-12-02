#!/bin/bash
# Inside an Android emulator. Opens page in Chrome, taps demo, reads page play log via DevTools. Checks play events, not sound.
URL=${1:-https://si-rebels.github.io/t/sn-4f9k2q7xw/v3.html}
cd "$(dirname "$0")"; npm i --silent puppeteer-core
adb wait-for-device
adb shell 'echo "_ --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell chmod 755 /data/local/tmp/chrome-command-line
adb shell settings put global window_animation_scale 0
adb shell pm clear com.android.chrome
adb shell am set-debug-app --persistent com.android.chrome
adb shell am start -a android.intent.action.VIEW -d "$URL" com.android.chrome
for i in $(seq 1 30); do
  adb shell cat /proc/net/unix | grep -q chrome_devtools_remote && break; sleep 2
done
adb shell cat /proc/net/unix | grep chrome_devtools_remote || echo "NO DEVTOOLS SOCKET"
adb forward tcp:9222 localabstract:chrome_devtools_remote
for i in $(seq 1 30); do curl -sf http://127.0.0.1:9222/json/version && break; sleep 2; done
adb shell screencap -p /sdcard/s.png && adb pull /sdcard/s.png ./emulator.png || true
node - <<'J'
const pp=require('puppeteer-core');
(async()=>{const b=await pp.connect({browserURL:'http://127.0.0.1:9222'});
let p;for(let i=0;i<20&&!p;i++){p=(await b.pages()).find(x=>x.url().includes('v3.html'));if(!p)await new Promise(r=>setTimeout(r,2000));}
if(!p){console.log('page not found',(await b.pages()).map(x=>x.url()));process.exit(1);}
await new Promise(r=>setTimeout(r,3000));
await p.evaluate(()=>document.getElementById('demo2').click());await new Promise(r=>setTimeout(r,40000));
const L=await p.evaluate(()=>window.__t.LOG);
console.log('clips',L.audio.length,'speech',L.speech.length);
if(L.audio.length<3||L.speech.length<3){console.log('FAIL');process.exit(1);}console.log('PASS');process.exit(0);})().catch(e=>{console.log('ERR',e.message);process.exit(1);});
J
