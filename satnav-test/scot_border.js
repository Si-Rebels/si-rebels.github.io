// usage: node scot_border.js URL
// Regression: the Scot demo must not go silent at/after the England-Scotland border.
// v6 bug: the A74(M)/M74 leg is one 23.5 km step, so at 250 km/h no announcement
// band is crossed for ~7 min of driving and the Scottish voice is never heard.
// Asserts, on a virtual-clock full-speed run from t=0 (no teleport):
//   1. the zone switch to scottish is detected and logged;
//   2. an announcement happens within [-1.5 km, +4.5 km] of the border;
//   3. a scottish_* clip plays after the border;
//   4. after the first 4 km, no silence gap between announcements exceeds 70 s.
const pp=require('puppeteer-core');
const URL=process.argv[2];
(async()=>{const b=await pp.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage();
await p.evaluateOnNewDocument(()=>{window.requestAnimationFrame=()=>0;window.__vt=0;window.__q=[];const D0=Date.now();Date.now=()=>D0+window.__vt*1000;
 window.SpeechSynthesisUtterance=function(t){this.text=t;};
 Object.defineProperty(window,'speechSynthesis',{value:{speaking:false,pending:false,getVoices:()=>[],cancel(){window.__q=window.__q.filter(x=>!x.tts);},
  speak(u){const e={at:window.__vt+0.32*u.text.split(/\s+/).length,tts:1,f:()=>u.onend&&u.onend({})};window.__q.push(e);}},configurable:true});
 HTMLMediaElement.prototype.play=function(){const el=this;if(/^data:audio\/mpeg;base64,AAAA/.test(el.src))return Promise.resolve();
  window.__q.push({at:window.__vt+1.0,f:()=>el.onended&&el.onended()});return Promise.resolve();};
 HTMLMediaElement.prototype.pause=function(){};});
await p.goto(URL,{waitUntil:'load'});
let ok=false;for(let i=0;i<60;i++){ok=await p.evaluate(()=>!!(window.__t&&window.__t.startDemo));if(ok)break;await new Promise(r=>setTimeout(r,500));}
if(!ok){console.log('FAIL: window.__t never appeared');await b.close();process.exit(1);}
await p.evaluate(()=>window.__t.startDemo('scot'));
for(let i=0;i<40;i++){if(await p.evaluate(()=>!!window.__t.demo()))break;await new Promise(r=>setTimeout(r,500));}
const r=await p.evaluate(()=>{const t=window.__t;t.demo().v=250/3.6;const hz=0.1;
 // locate the border: first route distance whose interpolated position is in the scottish zone
 const pts=t.demo().pts,cum=t.demo().cum,total=t.demo().total;
 function posAt(d){let j=1;while(j<pts.length&&cum[j]<d)j++;const i0=Math.max(0,j-1),i1=Math.min(pts.length-1,j);
  const span=cum[i1]-cum[i0];let f=span>0?(d-cum[i0])/span:0;f=Math.max(0,Math.min(1,f));
  return [pts[i0][0]+(pts[i1][0]-pts[i0][0])*f,pts[i0][1]+(pts[i1][1]-pts[i0][1])*f];}
 let border=-1;for(let d=0;d<=total;d+=100){const q=posAt(d);if(t.zoneAt(q[0],q[1])==='scottish'){border=d;break;}}
 if(border>0){let lo=Math.max(0,border-100),hi=border;while(hi-lo>10){const mid=(lo+hi)/2;const q=posAt(mid);
  if(t.zoneAt(q[0],q[1])==='scottish')hi=mid;else lo=mid;}border=hi;}
 // drive the full demo from t=0, no teleport, stamping each log entry with route distance and sim time
 let g=0,lastInstr=0,lastAudio=0;const anns=[],scotClips=[],zones=[],gaps=[];let lastAnnT=null,lastAnnD=0;
 while(t.demo()&&g++<400000){window.__vt+=hz;
  const due=window.__q.filter(x=>x.at<=window.__vt);window.__q=window.__q.filter(x=>x.at>window.__vt);due.forEach(x=>x.f());
  t.tick(hz);
  const d=t.demo()?t.demo().dist:total;
  const ni=t.LOG.instr.slice(lastInstr);lastInstr=t.LOG.instr.length;
  for(const a of ni){if(a.t==='zone')zones.push({v:a.v,d:Math.round(d),t:Math.round(window.__vt)});
   if(a.t==='accent'){anns.push({d:Math.round(d),t:window.__vt,a:a.v});
    if(lastAnnT!==null&&d>4000)gaps.push(window.__vt-lastAnnT);lastAnnT=window.__vt;lastAnnD=d;}}
  const na=t.LOG.audio.slice(lastAudio);lastAudio=t.LOG.audio.length;
  for(const k of na){if(/^scottish_/.test(k))scotClips.push({k,d:Math.round(d),t:Math.round(window.__vt)});}}
 const maxGap=gaps.length?Math.max.apply(null,gaps):0;
 const nearBorder=anns.filter(a=>border>=0&&a.d>=border-1500&&a.d<=border+4500);
 const afterBorder=scotClips.filter(c=>border>=0&&c.d>border);
 return {border:Math.round(border),total:Math.round(total),annCount:anns.length,zoneLogs:zones,
  nearBorder:nearBorder.slice(0,4),scotClipsAfter:afterBorder.slice(0,4),maxGap:Math.round(maxGap*10)/10,sim:Math.round(window.__vt)};});
console.log(JSON.stringify(r,null,1));
let fail=false;
if(r.border<0){console.log('FAIL: scottish zone never reached on the route');fail=true;}
if(!r.zoneLogs.some(z=>z.v==='scottish')){console.log('FAIL: no accent-zone switch to scottish was logged');fail=true;}
if(!r.nearBorder.length){console.log('FAIL: no announcement within [-1.5 km, +4.5 km] of the border');fail=true;}
if(!r.scotClipsAfter.length){console.log('FAIL: no scottish_* clip played after the border');fail=true;}
if(r.maxGap>70){console.log('FAIL: silence gap of '+r.maxGap+' s between announcements (limit 70 s)');fail=true;}
const EXPECT=process.argv[3];
if(EXPECT&&!r.scotClipsAfter.some(c=>c.k===EXPECT)){console.log('FAIL: expected clip '+EXPECT+' never played after the border');fail=true;}
console.log(fail?'FAIL scot-border regression':'PASS scot-border: zone switch logged, announced at the border, scottish clips after it, max gap '+r.maxGap+' s'+(EXPECT?' ('+EXPECT+' heard)':''));
await b.close();process.exit(fail?1:0);})().catch(e=>{console.error('ERROR',e.message);process.exit(1);});
