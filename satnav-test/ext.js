const fs=require('fs');global.window={};const SRC=process.argv[2]||'clips2.js';eval(fs.readFileSync(SRC,'utf8'));
for(const k in window.SN_CLIPS){fs.writeFileSync('clips/'+k+'.mp3',Buffer.from(window.SN_CLIPS[k].split(',')[1],'base64'));}
console.log(SRC,Object.keys(window.SN_CLIPS).length);
