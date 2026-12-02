(()=>{let cur=null;const voices=[{name:'Piper Alan (test)',lang:'en-GB',default:true,localService:true,voiceURI:'piper'}];
window.__spoken=[];
const ss={speaking:false,pending:false,getVoices:()=>voices,onvoiceschanged:null,
 cancel(){if(cur){cur.a.pause();cur.u.onerror&&cur.u.onerror({});cur=null;}ss.speaking=false;},
 speak(u){window.__spoken.push({t:performance.now(),text:u.text});ss.speaking=true;
  const a=new Audio();cur={a,u};window.ttsB64(u.text).then(b=>{if(cur&&cur.a===a){const bin=atob(b),arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);a.src=URL.createObjectURL(new Blob([arr],{type:'audio/wav'}));a.play().catch(e=>{window.__spoken.push({perr:String(e)});u.onerror&&u.onerror({});});}});
  a.onended=()=>{if(cur&&cur.a===a){cur=null;ss.speaking=false;}u.onend&&u.onend({});};
  a.onerror=()=>{window.__spoken.push({err:String(a.error&&a.error.message),code:a.error&&a.error.code});u.onerror&&u.onerror({});};}};
Object.defineProperty(window,'speechSynthesis',{value:ss,configurable:true});
window.SpeechSynthesisUtterance=function(t){this.text=t;this.lang='';this.rate=1;this.voice=null;};})();
