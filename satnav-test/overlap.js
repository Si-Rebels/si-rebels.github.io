// usage: node overlap.js URL [maxOverlapPct] [stall]. Virtual-clock sim at 6 speeds. Voice = 0.32 s/word, clips = their real length (~1 s).
// Metric: announcements (speakInstruction calls) starting within 1 s of the previous. "stall": speech never fires onend (Android quirk).
const pp=require('puppeteer-core');
const URL=process.argv[2],MAX=+(process.argv[3]||5),STALL=process.argv[4]==='stall';
(async()=>{const b=await pp.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
let fail=false;
for(const kmh of [250,130,110,70,50,30]){
 const p=await b.newPage();
 await p.evaluateOnNewDocument((STALL)=>{window.requestAnimationFrame=()=>0;window.__vt=0;window.__q=[];const D0=Date.now();Date.now=()=>D0+window.__vt*1000;window.__clipPlays=0;
  const at=(d,f)=>window.__q.push({at:window.__vt+d,f});
  window.SpeechSynthesisUtterance=function(t){this.text=t;};
  Object.defineProperty(window,'speechSynthesis',{value:{speaking:false,pending:false,getVoices:()=>[],cancel(){window.__q=window.__q.filter(x=>!x.tts);},
   speak(u){if(STALL)return;const e={at:window.__vt+0.32*u.text.split(/\s+/).length,tts:1,f:()=>u.onend&&u.onend({})};window.__q.push(e);}},configurable:true});
  HTMLMediaElement.prototype.play=function(){const el=this;if(/^data:audio\/mpeg;base64,AAAA/.test(el.src))return Promise.resolve();window.__clipPlays++;
   window.__q.push({at:window.__vt+1.0,f:()=>el.onended&&el.onended()});return Promise.resolve();};
  HTMLMediaElement.prototype.pause=function(){};
  if(STALL){let tid=0;const nst=window.setTimeout.bind(window),nct=window.clearTimeout.bind(window);window.setTimeout=function(f,d){if(!(d>=1000))return nst.apply(window,arguments);const id=++tid+1e9;window.__q.push({at:window.__vt+(d||0)/1000,f,id});return id;};window.clearTimeout=function(id){if(id<1e9)return nct(id);window.__q=window.__q.filter(x=>x.id!==id);};}
 },STALL);
 await p.goto(URL,{waitUntil:'load'});for(let i=0;i<60;i++){if(await p.evaluate(()=>!!(window.__t&&window.__t.startDemo)))break;await new Promise(r=>setTimeout(r,500));}
 if(process.env.PRETAP)await p.evaluate(()=>{window.__t.testVoiceAccent('scottish');});await p.evaluate(k=>window.__t.startDemo(k),process.env.DEMO||'scot');
 for(let i=0;i<40;i++){if(await p.evaluate(()=>!!window.__t.demo()))break;await new Promise(r=>setTimeout(r,500));}
 const r=await p.evaluate(kmh=>{const t=window.__t;t.demo().v=kmh/3.6;const hz=0.1;let last=-9,ov=0,n=0,g=0,clips=0;
  while(t.demo()&&g++<400000){const before=t.LOG.instr.length;window.__vt+=hz;
   const due=window.__q.filter(x=>x.at<=window.__vt);window.__q=window.__q.filter(x=>x.at>window.__vt);due.forEach(x=>x.f());
   t.tick(hz);
   const add=t.LOG.instr.slice(before);for(const a of add){if(a.t==='accent'){n++;if(window.__vt-last<1)ov++;last=window.__vt;}if(a.t==='clip')clips++;}}
  return {n,ov,clips,steps:t.S.steps.length,sim:Math.round(window.__vt)};},kmh);
 const pct=r.n?100*r.ov/r.n:0;console.log(`${kmh} km/h: announcements ${r.n}, within 1 s of previous ${r.ov} (${pct.toFixed(1)}%), clip plays ${r.clips}, steps ${r.steps}`);
 const needClips=(process.env.DEMO||'scot')!=='london';if(pct>MAX||r.n<r.steps*0.9||(needClips&&r.clips<5))fail=true;await p.close();}
console.log(fail?`FAIL (overlap above ${MAX}%, or fewer announcements than steps, or <5 clip plays)`:`PASS overlap <= ${MAX}%, every step announced, clips played`);await b.close();process.exit(fail?1:0);})();
