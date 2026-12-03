// Plays selected real clips one by one, 4 s apart, in the page's own Audio path. Logs wall-clock start per clip.
const pp=require('puppeteer-core'),fs=require('fs');
const URL=process.argv[2];
const KEYS=['northern_turn_right','northern_second_exit','northern_continue','scottish_continue','scottish_keep_left'];
(async()=>{const b=await pp.launch({executablePath:'/usr/bin/google-chrome',headless:false,args:['--no-sandbox','--disable-gpu']});
const p=await b.newPage();await p.goto(URL,{waitUntil:'load'});await new Promise(r=>setTimeout(r,1500));
// Warm-up: play 1.5 s of silence through the same Audio path so the sink and the stream are awake before the first real clip.
await p.evaluate(async()=>{const sr=8000,n=sr*1.5,b=new ArrayBuffer(44+n*2),v=new DataView(b);const w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i));};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 const a=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));try{await a.play();}catch(e){}await new Promise(r=>setTimeout(r,2000));});
const out=[];
for(const k of KEYS){const t0=Date.now()/1000;
 const r=await p.evaluate(async k=>{const a=new Audio();const c=window.SN_CLIPS||{};if(!c[k])return {missing:true};a.src=c[k];
  const done=new Promise(res=>{a.onended=()=>res('ended');a.onerror=()=>res('error');setTimeout(()=>res('timeout'),3500);});
  try{await a.play()}catch(e){return {rej:String(e)}}return {res:await done,ct:a.currentTime,dur:a.duration};},k);
 out.push({k,t0,t1:Date.now()/1000,r});await new Promise(r=>setTimeout(r,500));}
fs.writeFileSync('clipcheck.json',JSON.stringify(out));console.log(JSON.stringify(out.map(o=>[o.k,o.r])));await b.close();})();
