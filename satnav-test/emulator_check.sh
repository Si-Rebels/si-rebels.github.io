#!/bin/bash
# Runs inside an Android emulator (Chrome on Android). Opens page, taps demo, checks page play log via DevTools. Checks play events, not sound.
set -e; URL=${1:-https://si-rebels.github.io/t/sn-4f9k2q7xw/v3.html}
adb shell pm clear com.android.chrome || true
adb shell am start -a android.intent.action.VIEW -d "$URL" com.android.chrome; sleep 15
adb forward tcp:9222 localabstract:chrome_devtools_remote
cd "$(dirname "$0")"; npm i --silent puppeteer-core
node - <<'J'
const pp=require('puppeteer-core');
(async()=>{const b=await pp.connect({browserURL:'http://127.0.0.1:9222'});
const p=(await b.pages()).find(x=>x.url().includes('v3.html'));
await p.evaluate(()=>document.getElementById('demo2').click());await new Promise(r=>setTimeout(r,40000));
const L=await p.evaluate(()=>window.__t.LOG);
console.log('clips',L.audio.length,'speech',L.speech.length,'errors',(L.errors||[]).length);
if(L.audio.length<3||L.speech.length<3)process.exit(1);console.log('PASS');process.exit(0);})();
J
