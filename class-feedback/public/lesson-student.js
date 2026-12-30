const $=id=>document.getElementById(id);
const form=$('assessment'),course=$('course'),group=$('group'),submit=$('submitRating');
let catalog=null,current=null,widget=null,token='',generation=0,sending=false,scriptPromise;
const memoryKeys=new Map();
function node(tag,value,cls){const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e}
function notice(id,message,kind=''){const e=$(id);e.textContent=message;e.className='notice '+kind}
async function api(query='',data){
  const r=await fetch('/api/lessons'+query,{cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const d=await r.json().catch(()=>({error:'服务返回异常'}));if(!r.ok)throw Error(d.error||'请求失败');return d;
}
function key(id){
  const storage='class-lesson-key:'+id;
  let value=memoryKeys.get(id);
  try{value=localStorage.getItem(storage)||value}catch{}
  if(!/^[a-f0-9]{64}$/.test(value||'')){
    value=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    try{localStorage.setItem(storage,value)}catch{}
  }
  memoryKeys.set(id,value);return value;
}
function completed(id){try{return localStorage.getItem('class-lesson-done:'+id)==='1'}catch{return false}}
function remember(id){try{localStorage.setItem('class-lesson-done:'+id,'1')}catch{}}
function sync(){submit.disabled=sending||!token||!current||!form.checkValidity()}
function removeWidget(){token='';if(widget!==null&&window.turnstile){try{window.turnstile.remove(widget)}catch{}}widget=null;$('challenge').replaceChildren();sync()}
function loadTurnstile(){
  if(window.turnstile?.render)return Promise.resolve();
  if(scriptPromise)return scriptPromise;
  scriptPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    window.onLessonTurnstileReady=()=>{clearTimeout(timer);resolve();delete window.onLessonTurnstileReady};
    const timer=setTimeout(()=>{delete window.onLessonTurnstileReady;script.remove();reject(Error('验证服务加载超时'))},15000);
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onLessonTurnstileReady';
    script.onerror=()=>{clearTimeout(timer);delete window.onLessonTurnstileReady;script.remove();reject(Error('验证脚本加载失败'))};
    script.async=true;document.head.append(script);
  }).catch(e=>{scriptPromise=null;throw e});return scriptPromise;
}
async function initVerification(version){
  token='';sync();notice('verificationStatus','正在加载人机验证…');
  try{
    if(!catalog.sitekey)throw Error('人机验证尚未配置');
    await loadTurnstile();if(generation!==version||!current)return;
    widget=window.turnstile.render('#challenge',{sitekey:catalog.sitekey,action:'lesson_understanding',appearance:'always',size:'flexible','response-field':false,
      callback:v=>{if(generation!==version)return;token=v;notice('verificationStatus','验证通过','ok');sync()},
      'expired-callback':()=>{if(generation!==version)return;token='';sync();notice('verificationStatus','验证已过期，正在重新验证');if(widget!==null)window.turnstile.reset(widget)},
      'error-callback':code=>{if(generation!==version)return;token='';sync();notice('verificationStatus','验证失败，请刷新后重试（'+code+'）','error');console.error('Turnstile:',code)}
    });
  }catch(e){if(generation===version){notice('verificationStatus',e.message+'，请刷新后重试。','error');console.error(e)}}
}
function showDone(){form.hidden=true;$('done').hidden=false;removeWidget()}
function render(lesson){
  $('lessonTitle').textContent=lesson.title;$('lessonMeta').textContent='AE · '+lesson.group_code+' 组';
  const root=$('questions');root.replaceChildren();
  for(const point of lesson.points){
    const field=node('fieldset',null,'question');field.append(node('legend',point.position+'. '+point.body));
    const options=node('div',null,'rating-options');
    for(const [value,label] of [[2,'理解了 · I understand'],[1,'部分理解 · I am still unsure'],[0,'还没理解 · I need more explanation']]){
      const option=node('label'),input=node('input');input.type='radio';input.name='p'+point.position;input.value=String(value);input.required=true;
      option.append(input,node('span',label));options.append(option);
    }
    field.append(options);root.append(field);
  }
  form.hidden=false;sync();
}
async function loadLesson(){
  const version=++generation;current=null;removeWidget();form.reset();form.hidden=true;$('done').hidden=true;notice('result','');
  if(!course.value||!group.value){notice('loadStatus','请选择你所在的课程和小组。');return}
  notice('loadStatus','正在加载本节课…');
  try{
    const d=await api('?view=current&course='+encodeURIComponent(course.value)+'&group='+encodeURIComponent(group.value));
    if(generation!==version)return;
    if(!d.lesson){notice('loadStatus','这个小组目前没有待评价的课次，请等待老师发布。');return}
    current=d.lesson;key(current.id);notice('loadStatus','');
    if(completed(current.id)){showDone();return}
    render(current);await initVerification(version);
  }catch(e){if(generation===version)notice('loadStatus',e.message,'error')}
}
course.onchange=group.onchange=loadLesson;
form.onchange=sync;
form.onsubmit=async e=>{
  e.preventDefault();if(!current||sending||!token||!form.checkValidity())return;
  const lesson=current,version=generation,fields=new FormData(form);
  sending=true;course.disabled=group.disabled=true;sync();notice('result','正在发送…');
  try{
    await api('',{action:'respond',lesson_id:lesson.id,browser_key:key(lesson.id),ratings:lesson.points.map(p=>({position:p.position,rating:Number(fields.get('p'+p.position))})),comment:String(fields.get('comment')||''),turnstile_token:token});
    remember(lesson.id);if(generation===version){notice('result','');showDone()}
  }catch(e){if(generation===version){notice('result',e.message,'error');token='';if(widget!==null)window.turnstile.reset(widget)}}
  finally{sending=false;course.disabled=group.disabled=false;sync()}
};
(async()=>{
  try{
    catalog=await api();course.replaceChildren(new Option('请选择科目',''));
    for(const c of catalog.courses)course.append(new Option(c.code+' · '+c.title,c.id));
    for(const g of catalog.groups)group.append(new Option(g+' 组',g));
    course.disabled=group.disabled=false;notice('loadStatus','请选择你所在的课程和小组。');
  }catch(e){notice('loadStatus',e.message,'error')}
})();
