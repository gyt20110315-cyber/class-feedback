/* Theme & presentation-only enhancement, no requests or business hooks. */
(()=>{'use strict';
const key='echo-appearance',doc=document,html=doc.documentElement;
const media=window.matchMedia?.('(prefers-color-scheme: dark)'),motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
const valid=v=>['system','light','dark'].includes(v);
let choice='system';try{const v=localStorage.getItem(key);if(valid(v))choice=v}catch{}
const apply=()=>{html.dataset.echoTheme=choice==='system'?(media?.matches?'dark':'light'):choice;html.dataset.echoAppearance=choice};
apply();
const selects=[];
function sync(){apply();selects.forEach(el=>el.value=choice)}
function change(v){if(!valid(v))return;choice=v;try{localStorage.setItem(key,v)}catch{}sync()}
function mediaChange(){if(choice==='system')sync()}
media?.addEventListener?.('change',mediaChange);
window.addEventListener('storage',e=>{if(e.key===key){choice=valid(e.newValue)?e.newValue:'system';sync()}});
function init(){
 if(!doc.body?.hasAttribute('data-echo-v3'))return;
 const en=window.EchoLanguage?.lang==='en'||html.lang==='en';
 const L=(zh,eng)=>en?eng:zh;
 function create(){const label=doc.createElement('label');label.className='echo-theme';const text=doc.createElement('span');text.textContent=L('外观','Appearance');const select=doc.createElement('select');select.setAttribute('aria-label',L('网站外观','Website appearance'));select.dataset.echoUi='1';for(const [v,z,e] of [['system','跟随系统','System'],['light','浅色','Light'],['dark','深色','Dark']]){const o=doc.createElement('option');o.value=v;o.textContent=L(z,e);select.append(o)}select.value=choice;select.addEventListener('change',()=>change(select.value));selects.push(select);label.append(text,select);return label}
 const langs=[...doc.querySelectorAll('.echo-lang')];
 if(langs.length){langs.forEach(lang=>{const parent=lang.parentElement;if(!parent||parent.querySelector('.echo-theme'))return;const group=doc.createElement('div');group.className='echo-theme-group';lang.before(group);group.append(lang,create())})}
 else{const wrap=doc.createElement('div');wrap.className='echo-theme-fixed';wrap.append(create());doc.body.append(wrap)}
 const principle=doc.getElementById?.('echo-v3-principles'),form=doc.getElementById?.('feedback');
 if(principle&&form){const jump=doc.createElement('a');jump.className='echo-jump-form';jump.href='#feedback';jump.textContent=L('直接填写反馈 ↓','Jump to feedback ↓');principle.before(jump)}
 const pointer=window.matchMedia?.('(hover: hover) and (pointer: fine)');
 if(pointer?.matches&&!motion?.matches){
  let frame=0,pending=null;
  for(const el of doc.querySelectorAll('.paper,.echo-principles,.student-card,.login-card,.site-head,body[data-echo-v3=home]>header')){
   el.classList.add('echo-glint');el.addEventListener('pointermove',ev=>{if(motion?.matches)return;pending={el,x:ev.clientX,y:ev.clientY};if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!pending)return;const {el,x,y}=pending;pending=null;const r=el.getBoundingClientRect();el.style.setProperty('--echo-x',Math.round(x-r.left)+'px');el.style.setProperty('--echo-y',Math.round(y-r.top)+'px')})},{passive:true})
  }
 }
 if(!motion?.matches){const page=doc.querySelector('body > main,.login-card');page?.classList.add('echo-page-enter')}
 // Only annotate explicit loading states; never replace text, form status, or hidden flags.
 const loading=/^(正在加载|正在查询|正在发送|正在重新验证|Loading\b|Looking up\b|Submitting\b|Verifying again\b)/i;
 const targets=[...doc.querySelectorAll('#verificationStatus,#loadStatus,#teacherNotice,#receiptStatus,#status')];
 const update=()=>targets.forEach(e=>e.classList.toggle('echo-loading',loading.test(e.textContent.trim())));
 update();
 const observer=new MutationObserver(update);
 targets.forEach(e=>observer.observe(e,{childList:true,characterData:true,subtree:true}));
 for(const e of doc.querySelectorAll('#receipt,#done')){
  let wasHidden=e.hidden;new MutationObserver(()=>{if(wasHidden&&!e.hidden){e.classList.remove('echo-success-pulse');if(!motion?.matches){void e.offsetWidth;e.classList.add('echo-success-pulse')}}wasHidden=e.hidden}).observe(e,{attributes:true,attributeFilter:['hidden']})
 }
}
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
