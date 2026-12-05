#!/bin/bash
# Inside an Android emulator. Opens page in Chrome, taps demo, reads page play log via DevTools. Checks play events, not sound.
URL=${1:-https://si-rebels.github.io/t/sn-4f9k2q7xw/v4.html}
cd "$(dirname "$0")"; npm i --silent puppeteer-core
adb wait-for-device
adb shell 'echo "_ --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line'
adb shell chmod 755 /data/local/tmp/chrome-command-line
adb shell settings put global window_animation_scale 0
adb shell pm clear com.android.chrome
adb shell am set-debug-app --persistent com.android.chrome
# Retry once: on emulator flakes Chrome sometimes never opens its DevTools socket on the first launch.
for attempt in 1 2; do
  adb shell am start -a android.intent.action.VIEW -d "$URL" com.android.chrome
  for i in $(seq 1 30); do
    adb shell cat /proc/net/unix | grep -q chrome_devtools_remote && break; sleep 2
  done
  adb shell cat /proc/net/unix | grep -q chrome_devtools_remote && break
  echo "NO DEVTOOLS SOCKET (attempt $attempt)"
  adb shell am force-stop com.android.chrome
  sleep 5
done
adb shell cat /proc/net/unix | grep chrome_devtools_remote || { echo "NO DEVTOOLS SOCKET after retry"; exit 1; }
adb forward tcp:9222 localabstract:chrome_devtools_remote
for i in $(seq 1 30); do curl -sf http://127.0.0.1:9222/json/version && break; sleep 2; done
adb shell screencap -p /sdcard/s.png && adb pull /sdcard/s.png ./emulator.png || true
curl -s http://127.0.0.1:9222/json/list | head -40
curl -s -X PUT "http://127.0.0.1:9222/json/new?$URL" > /dev/null || true
sleep 15
npm i --silent ws
node - "$URL" <<'J'
const WebSocket=require('ws'),http=require('http');
const get=u=>new Promise((res,rej)=>http.get(u,r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(d));}).on('error',rej));
(async()=>{
let tab;for(let i=0;i<30&&!tab;i++){const l=JSON.parse(await get('http://127.0.0.1:9222/json/list'));tab=l.find(t=>t.type==='page'&&t.url.includes(process.argv[2]));if(!tab)await new Promise(r=>setTimeout(r,2000));}
if(!tab){console.log('FAIL no target tab in /json/list');process.exit(1);}
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.on('open',r));
let id=0;const pend={};ws.on('message',m=>{const j=JSON.parse(m);if(pend[j.id]){pend[j.id](j);delete pend[j.id];}});
const ev=expr=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method:'Runtime.evaluate',params:{expression:expr,returnByValue:true,awaitPromise:true,userGesture:true}}));});
await new Promise(r=>setTimeout(r,3000));
console.log('page ready',(await ev('document.title')).result.result.value);
await ev(`(function(){window.__pl={calls:0,ok:0,rej:0,clipCalls:0,err:[]};var op=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){var el=this,isClip=/^data:audio/.test(el.src||'')&&el.src.indexOf('base64,AAAA')<0;window.__pl.calls++;if(isClip)window.__pl.clipCalls++;var r=op.apply(this,arguments);if(r&&r.then)r.then(function(){window.__pl.ok++;},function(e){if(isClip){window.__pl.rej++;window.__pl.err.push(e.name);}});return r;};window.__pl.tts=0;try{var os=window.speechSynthesis.speak;window.speechSynthesis.speak=function(){window.__pl.tts++;return os.apply(this,arguments);};}catch(e){}})()`);
const hasT=(await ev('typeof window.__t')).result.result.value==='object';console.log('test hooks present (window.__t):',hasT);
await ev("document.getElementById('demo2').click()");
await new Promise(r=>setTimeout(r,40000));
if(true){ // verdict never depends on window.__t (stripped in obfuscated builds); obfuscated build: no window.__t, no clip key names. Judge only from what the browser itself does: play() calls on clip data sources, speechSynthesis.speak calls, and visible UI text.
  const pl=JSON.parse((await ev('JSON.stringify(window.__pl)')).result.result.value);
  const ui=(await ev("JSON.stringify({title:document.title,msg:(document.getElementById('msg')||{}).textContent,status:(document.getElementById('navstatus')||{}).textContent})")).result.result.value;
  try{if(hasT){const x=(await ev('JSON.stringify({clips:window.__t.LOG.instr.filter(function(i){return i.t==="clip"}).length})')).result.result.value;console.log('info only (window.__t present):',x);}}catch(e){}
  console.log('OB-SAFE SUMMARY play() calls',pl.calls,'on clip data sources',pl.clipCalls,'resolved',pl.ok,'rejected',pl.rej,pl.err.join(','),'| speechSynthesis.speak calls',pl.tts,'| ui',ui);
  if(pl.clipCalls<3||pl.rej>0||pl.tts<3){console.log('FAIL');process.exit(1);}console.log('PASS (ob-safe)');process.exit(0);
}
const o=(await ev('JSON.stringify({a:window.__t.LOG.audio,s:window.__t.LOG.speech})')).result.result.value;
const dg=(await ev(`JSON.stringify({ua:navigator.userAgent,clipsMissing:!!window.__clipsMissing,nClips:Object.keys(window.SN_CLIPS||{}).length,demoStart:window.__t.LOG.demoStart,pos:window.__t.S.pos,accentNow:window.__t.zoneAt(window.__t.S.pos?window.__t.S.pos[0]:54.9,window.__t.S.pos?window.__t.S.pos[1]:-2.9),hasNorthernContinue:window.__t.hasClip('northern_continue'),instr:window.__t.LOG.instr.slice(0,14),msg:document.getElementById('msg').textContent,status:document.getElementById('navstatus').textContent,activation:navigator.userActivation&&navigator.userActivation.hasBeenActive})`)).result.result.value;
console.log('DIAG',dg);
const pr=(await ev(`(function(){var a=new Audio();a.src=window.SN_CLIPS&&window.SN_CLIPS.northern_continue||'';return a.play().then(function(){return 'play ok'},function(e){return 'play rejected: '+e.name+' '+e.message});})()`)).result;console.log('DIRECT PLAY',JSON.stringify(pr));
const L=JSON.parse(o);
const ins=JSON.parse((await ev('JSON.stringify(window.__t.LOG.instr)')).result.result.value);
const clipReq=ins.filter(x=>x.t==='clip').length;
const pl=JSON.parse((await ev('JSON.stringify(window.__pl)')).result.result.value);
console.log('SUMMARY clip requests (instr log)',clipReq,'| play() calls total',pl.calls,'on clip data sources',pl.clipCalls,'| resolved',pl.ok,'rejected',pl.rej,pl.err.join(','),'| tts items',L.s.length,'| first clips',ins.filter(x=>x.t==='clip').slice(0,5).map(x=>x.v).join(','));
if(clipReq<3||pl.clipCalls<3||pl.rej>0||L.s.length<3){console.log('FAIL');process.exit(1);}console.log('PASS');process.exit(0);
})().catch(e=>{console.log('ERR',e.message);process.exit(1);});
J
