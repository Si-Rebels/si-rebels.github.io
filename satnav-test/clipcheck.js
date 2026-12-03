// Plays selected real clips one by one, 4 s apart, in the page's own Audio path. Logs wall-clock start per clip.
const pp=require('puppeteer-core'),fs=require('fs');
const URL=process.argv[2];
const KEYS=['northern_turn_right','northern_second_exit','northern_continue','scottish_continue','scottish_keep_left'];
(async()=>{const b=await pp.launch({executablePath:'/usr/bin/google-chrome',headless:false,args:['--no-sandbox','--disable-gpu']});
const p=await b.newPage();await p.goto(URL,{waitUntil:'load'});await new Promise(r=>setTimeout(r,1500));
const out=[];
for(const k of KEYS){const t0=Date.now()/1000;
 const r=await p.evaluate(async k=>{const a=new Audio();const c=window.SN_CLIPS||{};if(!c[k])return {missing:true};a.src=c[k];
  const done=new Promise(res=>{a.onended=()=>res('ended');a.onerror=()=>res('error');setTimeout(()=>res('timeout'),3500);});
  try{await a.play()}catch(e){return {rej:String(e)}}return {res:await done,ct:a.currentTime,dur:a.duration};},k);
 out.push({k,t0,t1:Date.now()/1000,r});await new Promise(r=>setTimeout(r,500));}
fs.writeFileSync('clipcheck.json',JSON.stringify(out));console.log(JSON.stringify(out.map(o=>[o.k,o.r])));await b.close();})();
