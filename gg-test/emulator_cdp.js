// Giggle Garden colours voice, real Chrome on Android emulator, raw CDP (same attach method as the satnav emulator check).
const WebSocket = require('ws'), http = require('http');
const URL_ = process.argv[2];
const get = u => new Promise((res, rej) => http.get(u, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(d)); }).on('error', rej));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAMES = { '#e03131': 'red', '#1971c2': 'blue', '#f2c200': 'yellow', '#2f9e44': 'green', '#8b4fbf': 'purple', '#f76707': 'orange' };
const CHEERS = ['Well done!', 'Yay, you found it!', 'Hooray!', 'Lovely!', 'Brilliant!'];
let fails = 0; const out = [];
const check = (n, ok, i) => { out.push((ok ? 'PASS ' : 'FAIL ') + n + (i ? '  [' + i + ']' : '')); console.log(out[out.length - 1]); if (!ok) fails++; };
(async () => {
  let tab; for (let i = 0; i < 30 && !tab; i++) { const l = JSON.parse(await get('http://127.0.0.1:9222/json/list')); tab = l.find(t => t.type === 'page' && t.url.includes(URL_.replace(/^https?:\/\//, ''))); if (!tab) await sleep(2000); }
  if (!tab) { console.log('INFRA no tab'); process.exit(3); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.on('open', r));
  let id = 0; const pend = {}; ws.on('message', m => { const j = JSON.parse(m); if (pend[j.id]) { pend[j.id](j); delete pend[j.id]; } });
  const send = (method, params) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return r.result.result.value; };
  await sleep(4000);
  console.log('ua:', await ev('navigator.userAgent'));
  console.log('speechSynthesis present:', await ev('("speechSynthesis" in window)'), ' voices:', await ev('speechSynthesis.getVoices().length'));
  await ev(`(function(){window.__sp=[];window.__osc=0;window.__errs=[];window.addEventListener('error',function(e){window.__errs.push(String(e.message))});
    var AC=window.AudioContext||window.webkitAudioContext;if(AC){var o=AC.prototype.createOscillator;AC.prototype.createOscillator=function(){window.__osc++;return o.apply(this,arguments)}}
    var ss=window.speechSynthesis,sp=ss.speak.bind(ss),ca=ss.cancel.bind(ss);
    ss.speak=function(u){var r={t:Date.now(),text:u.text,lang:u.lang};window.__sp.push(r);u.addEventListener('start',function(){r.started=true});u.addEventListener('end',function(){r.ended=true});return sp(u)};
    ss.cancel=function(){window.__sp.push({cancel:true});return ca()};})()`);
  const tap = async sel => { const b = JSON.parse(await ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)});var r=e.getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`)); await send('Input.synthesizeTapGesture', { x: b.x, y: b.y }); };
  const sp = async () => JSON.parse(await ev('JSON.stringify(window.__sp.filter(function(x){return x.text}))'));
  const osc = () => ev('window.__osc');
  const tgt = () => ev('document.getElementById("rtarget").style.getPropertyValue("--c").trim()');
  const opts = () => ev('JSON.stringify(Array.prototype.map.call(document.querySelectorAll("#ropts .ropt"),function(b){return b.getAttribute("data-colour")}))').then(JSON.parse);
  await tap('#bColours'); await sleep(500); await tap('.tier[data-tier="2-3"]'); await sleep(1800);
  const c0 = await tgt(), n0 = NAMES[c0.toLowerCase()];
  check('round started via real touch taps, target colour known', !!n0, c0 + ' -> ' + n0);
  let s = await sp();
  check('prompt spoken at round start', s.length >= 1 && s[0].text === 'Can you find the ' + n0 + ' one?', JSON.stringify(s.map(x => x.text)));
  console.log('INFO engine reported start/end for prompt:', s[0] && s[0].started, s[0] && s[0].ended);
  const os = await opts(); const wi = os.findIndex(c => c !== c0), ci = os.indexOf(c0);
  const n1 = (await sp()).length, o1 = await osc();
  await tap('#ropts .ropt:nth-child(' + (wi + 1) + ')'); await sleep(1500);
  check('wrong tap: no new speech, no sound', (await sp()).length === n1 && (await osc()) === o1);
  await sleep(7000); s = await sp(); check('gentle repeat after ~8s idle', s.length === n1 + 1 && s[s.length - 1].text === 'Can you find the ' + n0 + ' one?', 'count ' + s.length);
  await sleep(10500); s = await sp(); check('second repeat ~10s later', s.length === n1 + 2, 'count ' + s.length);
  await sleep(12000); s = await sp(); check('then stops', s.length === n1 + 2, 'count ' + s.length);
  const o2 = await osc(), nb = s.length;
  await tap('#ropts .ropt:nth-child(' + (ci + 1) + ')'); await sleep(2500);
  s = await sp(); const c2 = await tgt(), n2 = NAMES[c2.toLowerCase()], nw = s.slice(nb);
  check('correct tap: cheer then next prompt', nw.length >= 2 && CHEERS.includes(nw[0].text) && nw[1].text === 'Can you find the ' + n2 + ' one?', JSON.stringify(nw.map(x => x.text)));
  check('correct tap: sound plays', (await osc()) > o2);
  await ev('document.getElementById("playBack").click()'); await sleep(400);
  const nl = (await sp()).length; await sleep(9500); check('leaving the round: no more speech', (await sp()).length === nl);
  await ev('document.getElementById("gpSound").click()');
  await ev('document.querySelector(\'.tier[data-tier="2-3"]\').click()'); await sleep(1500);
  const no = (await sp()).length; const oo = await opts(), ct = await tgt();
  await tap('#ropts .ropt:nth-child(' + (oo.indexOf(ct) + 1) + ')'); await sleep(10000);
  check('Sound OFF: no prompt, no cheer, no repeat', (await sp()).length === no);
  check('no page errors', (await ev('window.__errs.length')) === 0);
  const shot = await send('Page.captureScreenshot', { format: 'png' }); require('fs').writeFileSync('colours-android-emulator.png', Buffer.from(shot.result.data, 'base64'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ERR', e.message); process.exit(/socket hang up|ECONNRESET|ECONNREFUSED|WebSocket|closed|timeout|EPIPE/i.test(String(e && e.message)) ? 3 : 1); });
