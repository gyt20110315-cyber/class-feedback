import {L,groupName,switcher,errorText} from './lesson-language.js';
import {insightApi,renderUpdates} from './lesson-insights.js';
const $=id=>document.getElementById(id);
switcher();
const form=$('assessment'),course=$('course'),group=$('group'),submit=$('submitRating');
let catalog=null,current=null,token='',generation=0,sending=false;
const memoryKeys=new Map();
function node(tag,value,cls){const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e}
function notice(id,message,kind=''){const e=$(id);e.textContent=message;e.className='notice '+kind}
async function api(query='',data){
  const r=await fetch('/api/lessons'+query,{cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const d=await r.json().catch(()=>({error:L('服务返回异常','Unexpected server response')}));if(!r.ok)throw Error(errorText(d.error)||L('请求失败','Request failed'));return d;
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
function updateProgress(){const bar=$('v31Progress'),label=$('v31ProgressText');if(!bar||!label)return;const root=$('questions'),total=new Set([...root.querySelectorAll('input[type=radio]')].map(x=>x.name)).size,done=root.querySelectorAll('input[type=radio]:checked').length;bar.max=total||1;bar.value=done;label.textContent=L('已评价 ','Rated ')+done+' / '+total;}
function sync(){updateProgress();submit.disabled=sending||!token||!current||!form.checkValidity()}
const verifyRetry=$('verificationRetry');
const verifier=window.EchoVerification.create({target:'#challenge',onState(state,value,error){
 token=value;verifyRetry.hidden=!['failed','expired'].includes(state);
 const messages={
 loading:['正在加载人机验证…','Loading verification…'],
 interactive:['请完成人机验证。','Complete the verification challenge.'],
 verified:['验证通过','Verified'],
 expired:['验证已过期，请重新验证。','Verification expired. Retry to continue.'],
 failed:['验证暂未完成，请重试。已填写的内容不会丢失。','Verification could not complete. Retry; your input is preserved.']
 };
 notice('verificationStatus',L(...messages[state]),state==='verified'?'ok':state==='failed'?'error':'');
 if(error)console.warn('Turnstile:',error);sync();
}});
function removeWidget(){token='';verifier.stop();verifyRetry.hidden=true;sync()}
async function initVerification(version,pending){
 if(generation!==version||!current)return;
 await verifier.start({language:window.EchoLanguage?.widgetLanguage||'auto',sitekey:catalog.sitekey,action:'lesson_understanding',appearance:'always',size:'flexible'},pending);
}
verifyRetry.onclick=()=>{if(!sending&&current)initVerification(generation)};
function showDone(){form.hidden=true;$('done').hidden=false;removeWidget()}
function render(lesson){
  $('lessonTitle').textContent=lesson.title;$('lessonMeta').textContent='AE · '+groupName(lesson.group_code)+(lesson.baseline_id?' · '+L('复讲评价','Follow-up'):'');
  const root=$('questions');root.replaceChildren();
  for(const point of lesson.points){
    const field=node('fieldset',null,'question');field.append(node('legend',point.position+'. '+point.body));
    const options=node('div',null,'rating-options');
    for(const [value,label] of [[2,L('理解了','I understand')],[1,L('部分理解','I partly understand')],[0,L('还没理解','I need more explanation')]]){
      const option=node('label'),input=node('input');input.type='radio';input.name='p'+point.position;input.value=String(value);input.required=true;
      option.append(input,node('span',label));options.append(option);
    }
    field.append(options);root.append(field);
  }
  form.hidden=false;sync();
}
async function loadLesson(){
  const version=++generation;current=null;$('teacherUpdates').hidden=true;removeWidget();form.reset();form.hidden=true;$('done').hidden=true;notice('result','');
  if(!course.value||!group.value){notice('loadStatus',L('请选择你所在的课程和小组。','Select your course and group.'));return}
  notice('loadStatus',L('正在加载本节课…','Loading lesson…'));
 const ready=window.EchoVerification.load();ready.catch(()=>{});
  insightApi('?view=updates&course='+encodeURIComponent(course.value)+'&group='+encodeURIComponent(group.value)).then(d=>{if(generation===version)renderUpdates($('teacherUpdates'),d.updates)}).catch(()=>{if(generation===version){$('teacherUpdates').hidden=false;$('teacherUpdates').textContent=L('教师回应暂不可用。','Teacher updates are temporarily unavailable.')}});
  try{
    const d=await api('?view=current&course='+encodeURIComponent(course.value)+'&group='+encodeURIComponent(group.value));
    if(generation!==version)return;
    if(!d.lesson){notice('loadStatus',L('这个小组目前没有待评价的课次，请等待老师发布。','No active lesson for this group. Please wait for your teacher.'));return}
    current=d.lesson;key(current.id);notice('loadStatus','');
    if(completed(current.id)){showDone();return}
    render(current);await initVerification(version,ready);
  }catch(e){if(generation===version)notice('loadStatus',errorText(e.message),'error')}
}
course.onchange=group.onchange=loadLesson;
form.onchange=sync;
form.onsubmit=async e=>{
  e.preventDefault();if(!current||sending||!token||!form.checkValidity())return;
  const lesson=current,version=generation,fields=new FormData(form);
  sending=true;course.disabled=group.disabled=true;sync();notice('result',L('正在发送…','Submitting…'));
  try{
    await api('',{action:'respond',lesson_id:lesson.id,browser_key:key(lesson.id),ratings:lesson.points.map(p=>({position:p.position,rating:Number(fields.get('p'+p.position))})),comment:String(fields.get('comment')||''),turnstile_token:token});
    remember(lesson.id);if(generation===version){notice('result','');showDone()}
  }catch(e){if(generation===version){notice('result',errorText(e.message),'error');token='';verifier.restart()}}
  finally{sending=false;course.disabled=group.disabled=false;sync()}
};
(async()=>{
  try{
    catalog=await api();course.replaceChildren(new Option(L('请选择科目','Select course'),''));
    for(const c of catalog.courses)course.append(new Option(c.code+' · '+c.title,c.id));
    for(const g of catalog.groups)group.append(new Option(groupName(g),g));
    course.disabled=group.disabled=false;notice('loadStatus',L('请选择你所在的课程和小组。','Select your course and group.'));
  }catch(e){notice('loadStatus',errorText(e.message),'error')}
})();
