// Giggle Garden colours voice test. Usage: node colours_voice.js URL MODE   (MODE: stub | real | nospeech) ; env CONNECT=http://127.0.0.1:9222 to use an existing Chrome, DEVICE=pixel|iphone
const ENGINE = process.env.ENGINE || 'puppeteer';
const puppeteer = ENGINE === 'playwright' ? null : require('puppeteer-core');
const PW = ENGINE === 'playwright' ? require('playwright') : null;
const URL_ = process.argv[2], MODE = process.argv[3] || 'stub';
const NAMES = {'#e03131':'red','#1971c2':'blue','#f2c200':'yellow','#2f9e44':'green','#8b4fbf':'purple','#f76707':'orange'};
const CHEERS = ['Well done!','Yay, you found it!','Hooray!','Lovely!','Brilliant!'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const results = [];
function check(name, ok, info) { results.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  [' + info + ']' : '')); if (!ok) fails++; }
const spy = (mode) => {
  window.__sp = []; window.__osc = 0; window.__errs = [];
  window.addEventListener('error', e => window.__errs.push(String(e.message)));
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) { const o = AC.prototype.createOscillator; AC.prototype.createOscillator = function () { window.__osc++; return o.apply(this, arguments); }; }
  if (mode === 'nospeech') { try { delete window.speechSynthesis; } catch (e) {} try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) {} try { delete window.SpeechSynthesisUtterance; } catch (e) {} return; }
  if (mode === 'stub') {
    const fake = { speaking: false, speak(u) { window.__sp.push({ t: Date.now(), text: u.text, lang: u.lang, pitch: u.pitch, rate: u.rate }); }, cancel() { window.__sp.push({ t: Date.now(), cancel: true }); }, getVoices() { return []; } };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    if (!window.SpeechSynthesisUtterance) window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    return;
  }
  const ss = window.speechSynthesis; const sp = ss.speak.bind(ss), ca = ss.cancel.bind(ss);
  ss.speak = function (u) { const r = { t: Date.now(), text: u.text, lang: u.lang }; window.__sp.push(r); u.addEventListener('start', () => r.started = true); u.addEventListener('end', () => r.ended = true); return sp(u); };
  ss.cancel = function () { window.__sp.push({ t: Date.now(), cancel: true }); return ca(); };
};
(async () => {
  let browser, page;
  if (ENGINE === 'playwright') {
    browser = await PW.webkit.launch();
    const ctx = await browser.newContext({ ...PW.devices[process.env.DEVICE === 'pixel' ? 'Pixel 5' : 'iPhone 13'] });
    page = await ctx.newPage();
    await page.addInitScript(spy, MODE);
    page.evaluateOnNewDocument = null;
  } else {
    if (process.env.CONNECT) browser = await puppeteer.connect({ browserURL: process.env.CONNECT, defaultViewport: null });
    else browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    if (process.env.CONNECT) { const ps = await browser.pages(); page = ps.find(p => p.url().startsWith('about:blank')) || ps[0]; console.log('using existing tab', page.url()); } else page = await browser.newPage();
    page.setDefaultTimeout(60000);
    if (!process.env.CONNECT) {
      const dev = process.env.DEVICE === 'iphone' ? puppeteer.KnownDevices['iPhone 13'] : puppeteer.KnownDevices['Pixel 5'];
      await page.emulate(dev);
    }
    await page.evaluateOnNewDocument(spy, MODE);
  }
  const logs = []; page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  console.log('goto'); await page.goto(URL_, { waitUntil: 'load', timeout: 90000 }); console.log('loaded'); await sleep(800);
  const sp = async () => (await page.evaluate(() => window.__sp)).filter(x => x.text);
  const osc = () => page.evaluate(() => window.__osc);
  const tgt = () => page.evaluate(() => getComputedStyle(document.getElementById('rtarget')).getPropertyValue('--c').trim() || document.getElementById('rtarget').style.getPropertyValue('--c').trim());
  const tapSel = async s => { await page.waitForSelector(s, ENGINE === 'playwright' ? { state: 'visible' } : { visible: true }); await page.tap(s); };
  // open Colours 2-3
  await tapSel('#bColours'); await sleep(300); await tapSel('.tier[data-tier="2-3"]'); await sleep(1200);
  const c0 = await tgt(); const name0 = NAMES[c0.toLowerCase()];
  check('round started, target colour known', !!name0, c0 + ' -> ' + name0);
  let s = await sp();
  if (MODE === 'nospeech') {
    check('no speech engine: round still works, no errors', logs.length === 0);
    const opts = await page.$$eval('#ropts .ropt', bs => bs.map(b => b.getAttribute('data-colour')));
    const t = opts.indexOf(c0); await page.tap('#ropts .ropt:nth-child(' + (t + 1) + ')'); await sleep(1500);
    const c1 = await tgt(); check('correct tap advances round without speech', c1 !== undefined && logs.length === 0, c0 + ' -> ' + c1);
    console.log(results.join('\n')); if (ENGINE === 'playwright' || !process.env.CONNECT) await browser.close(); else await page.close(); process.exit(fails ? 1 : 0);
  }
  check('prompt spoken at round start', s.length >= 1 && s[0].text === 'Can you find the ' + name0 + ' one?', JSON.stringify(s.map(x => x.text)));
  if (s[0]) check('voice settings match letters (en-GB)', s[0].lang === 'en-GB', s[0].lang);
  if (MODE === 'real') check('real engine reported start for prompt (info)', true, 'started=' + !!(s[0] && s[0].started));
  // wrong tap: silent
  const opts = await page.$$eval('#ropts .ropt', bs => bs.map(b => b.getAttribute('data-colour')));
  const wi = opts.findIndex(c => c !== c0), ci = opts.indexOf(c0);
  const n1 = (await sp()).length, o1 = await osc();
  await page.tap('#ropts .ropt:nth-child(' + (wi + 1) + ')'); await sleep(1500);
  check('wrong tap: no new speech, no sound', (await sp()).length === n1 && (await osc()) === o1, 'speech ' + n1 + '->' + (await sp()).length + ', osc ' + o1 + '->' + (await osc()));
  // idle repeats: timer restarted by wrong tap at ~T; expect repeat at +8s, then +10s, then stop
  const tWrong = Date.now() - 1500;
  await sleep(7000 - 0); // ~8.5s after wrong tap in total -> repeat expected by now
  s = await sp(); check('gentle repeat after ~8s idle', s.length === n1 + 1 && s[s.length - 1].text === 'Can you find the ' + name0 + ' one?', 'count ' + s.length);
  await sleep(10500); s = await sp(); check('second repeat after ~10s more', s.length === n1 + 2, 'count ' + s.length);
  await sleep(12000); s = await sp(); check('then stops (max 2 repeats per round)', s.length === n1 + 2, 'count ' + s.length);
  // correct tap: plink + cheer, then next prompt
  const o2 = await osc(); const nBefore = s.length;
  await page.tap('#ropts .ropt:nth-child(' + (ci + 1) + ')'); await sleep(1500);
  s = await sp(); const c2 = await tgt(); const name2 = NAMES[c2.toLowerCase()];
  const newer = s.slice(nBefore);
  check('correct tap: cheer spoken', newer.length >= 1 && CHEERS.includes(newer[0].text), JSON.stringify(newer.map(x => x.text)));
  check('correct tap: cheer comes before the next prompt', newer.length >= 2 && newer[1].text === 'Can you find the ' + name2 + ' one?', 'next target ' + name2);
  check('correct tap: sound plays (existing plink)', (await osc()) > o2);
  // Letters regression
  await page.evaluate(() => document.getElementById('playBack').click()); await sleep(300);
  const nLeave = (await sp()).length; await sleep(9500);
  check('leaving the round: no more speech', (await sp()).length === nLeave, 'count ' + nLeave + '->' + (await sp()).length);
  // Sound OFF: toggle then play
  await page.evaluate(() => document.getElementById('gpSound').click()); // soundOn=false
  await page.evaluate(() => document.getElementById('home') && 0);
  await page.evaluate(() => { const t = document.querySelector('.tier[data-tier="2-3"]'); t.click(); });
  await sleep(1500);
  const nOff = (await sp()).length;
  const oo = await page.$$eval('#ropts .ropt', bs => bs.map(b => b.getAttribute('data-colour'))); const ctt = await tgt();
  await page.tap('#ropts .ropt:nth-child(' + (oo.indexOf(ctt) + 1) + ')'); await sleep(1500);
  await sleep(9500);
  check('Sound OFF: no prompt, no cheer, no repeat', (await sp()).length === nOff, 'count ' + nOff + '->' + (await sp()).length);
  check('no page errors', logs.length === 0 && (await page.evaluate(() => window.__errs.length)) === 0, logs.join(';'));
  await page.screenshot({ path: 'colours-' + ENGINE + '-' + MODE + '-' + (process.env.DEVICE || 'pixel') + '.png' });
  console.log(results.join('\n'));
  if (ENGINE === 'playwright' || !process.env.CONNECT) await browser.close(); else await page.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log(results.join('\n')); console.log('TEST ERROR', e); process.exit(2); });
