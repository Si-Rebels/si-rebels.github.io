const pp=require('puppeteer-core'),fs=require('fs');
const URL=process.argv[2],MODE=process.argv[3],SECS=+process.argv[4]||30;
(async()=>{
const b=await pp.launch({executablePath:'/usr/bin/google-chrome',headless:false,args:['--no-sandbox','--use-fake-ui-for-media-stream','--disable-gpu','--allow-running-insecure-content','--disable-features=AutoupgradeMixedContent,MixedContentAutoupgrade,PrivateNetworkAccessSendPreflights,BlockInsecurePrivateNetworkRequests','--window-size=412,915']}); // default autoplay policy kept
const p=await b.newPage();await p.emulate({viewport:{width:412,height:915,deviceScaleFactor:2.6,isMobile:true,hasTouch:true},userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36'});
await p.exposeFunction('ttsB64',async t=>{const x=await fetch('http://127.0.0.1:8765/?t='+encodeURIComponent(t));return Buffer.from(await x.arrayBuffer()).toString('base64');});await p.evaluateOnNewDocument(fs.readFileSync('shim.js','utf8'));
p.on('requestfailed',q=>console.log('REQFAIL',q.url().slice(0,60),q.failure()&&q.failure().errorText));p.on('console',m=>{if(/blocked|mixed|CORS|ERR/i.test(m.text()))console.log('CON',m.text().slice(0,200))});p.on('pageerror',e=>console.log('PAGEERR',e.message));
const ctx=b.defaultBrowserContext();await ctx.overridePermissions(URL.split('/').slice(0,3).join('/'),['geolocation']);
await p.setGeolocation({latitude:54.89,longitude:-2.93,accuracy:10});
await p.goto(URL,{waitUntil:'load'});await new Promise(r=>setTimeout(r,1500));
if(MODE==='voices'){await p.tap('#demo2').catch(()=>{});}
else if(MODE==='accent'){await p.evaluate(()=>window.__t.S&&0);await p.evaluate(()=>window.__t.testVoiceAccent('scottish'));await new Promise(r=>setTimeout(r,6000));await p.evaluate(()=>window.__t.testVoiceAccent('standard'));}
else if(MODE==='demo'){await p.tap('#demo2');}
await new Promise(r=>setTimeout(r,SECS*1000));
const r=await p.evaluate(()=>({spoken:window.__spoken,audio:window.__t.LOG.audio,instr:window.__t.LOG.instr.slice(0,40)}));
fs.writeFileSync('run1.json',JSON.stringify(r,null,1));console.log(JSON.stringify(r.spoken).slice(0,600),r.audio.length);
await b.close();})();
