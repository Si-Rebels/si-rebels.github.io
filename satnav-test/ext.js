const fs=require('fs');global.window={};eval(fs.readFileSync('clips2.js','utf8'));
for(const k in window.SN_CLIPS){fs.writeFileSync('clips/'+k+'.mp3',Buffer.from(window.SN_CLIPS[k].split(',')[1],'base64'));}
console.log(Object.keys(window.SN_CLIPS).length);
