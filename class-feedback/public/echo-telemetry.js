(()=>{
'use strict';
const page=({home:'home','lesson-student':'lesson-feedback',receipt:'receipt'})[document.body?.dataset.echoV3];
if(!page||!window.crypto?.getRandomValues)return;
const host=document.querySelector('footer,.login-card');if(!host)return;
const key='echo-anonymous-analytics',sidKey='echo-visit-session';
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
let allowed=false,sid=null,last=0,visited=false,timer=0;
try{allowed=localStorage.getItem(key)==='yes'}catch{}
const wrap=document.createElement('div');wrap.className='echo-telemetry-consent';const label=document.createElement('span');
const toggle=document.createElement('button');toggle.type='button';toggle.className='secondary';
const lang=()=>document.documentElement.lang==='en';
function display(){label.textContent=lang()?'Optional anonymous visit statistics (no name, feedback or IP stored by this feature).':'可选匿名访问统计（本功能不保存姓名、反馈内容或 IP）。';toggle.textContent=lang()?(allowed?'Turn off statistics':'Allow statistics'):(allowed?'关闭统计':'允许统计')}
function send(type){
 if(!allowed||document.visibilityState!=='visible')return;
 if(type==='heartbeat'&&Date.now()-last<60000)return;
 if(!sid){try{sid=sessionStorage.getItem(sidKey)}catch{}if(!/^[a-f0-9]{32}$/.test(sid||'')){sid=random();try{sessionStorage.setItem(sidKey,sid)}catch{}}}
 const data={session:sid,type,page};if(type==='visit'){data.event=random();const nav=performance.getEntriesByType('navigation')[0];if(nav?.loadEventEnd>0)data.load_ms=Math.min(120000,Math.round(nav.loadEventEnd))}
 last=Date.now();fetch('/api/monitor',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true}).catch(()=>{});
}
function tick(){if(!allowed||document.visibilityState!=='visible')return;if(!visited){visited=true;send('visit')}else send('heartbeat')}
function sync(){clearInterval(timer);display();if(allowed){tick();timer=setInterval(tick,60000)}else{sid=null;visited=false;try{sessionStorage.removeItem(sidKey)}catch{}}}
toggle.onclick=()=>{allowed=!allowed;try{localStorage.setItem(key,allowed?'yes':'no')}catch{}sync()};
wrap.append(label,toggle);host.append(wrap);
document.addEventListener('visibilitychange',tick);window.addEventListener('pagehide',()=>clearInterval(timer));window.addEventListener('pageshow',sync);window.addEventListener('storage',e=>{if(e.key===key){allowed=e.newValue==='yes';sync()}});
if(document.readyState==='complete')sync();else window.addEventListener('load',sync,{once:true});
display();
})();
