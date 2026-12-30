import {L,groupName,switcher,errorText} from './lesson-language.js';
import {insightApi,renderInsights} from './lesson-insights.js';
import {guidance} from './lesson-guidance.js';
const $=id=>document.getElementById(id);
switcher();
const publishForm=$('publishForm'),ownerForm=$('ownerForm'),enrollmentForm=$('enrollmentForm');
let model=null,selected=null,requestVersion=0,summaryVersion=0;
function node(tag,value,cls){const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e}
function button(label,fn,cls='secondary'){const b=node('button',label,cls);b.type='button';b.addEventListener('click',fn);return b}
function status(message,kind=''){const e=$('teacherNotice');e.textContent=message;e.className='notice '+kind}
const fmt=s=>s?new Date(s.replace(' ','T')+'Z').toLocaleString(L('zh-CN','en-GB'),{timeZone:'Asia/Shanghai',hour12:false}):'';
async function api(query='',data){
  const r=await fetch('/api/lessons'+query,{cache:'no-store',credentials:'same-origin',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const d=await r.json().catch(()=>({error:L('服务返回异常','Unexpected server response')}));
  if(r.status===401)throw Error(L('请先返回教师后台登录','Sign in through the teacher dashboard first'));
  if(!r.ok)throw Error(errorText(d.error)||L('请求失败','Request failed'));return d;
}
async function run(fn,trigger){if(trigger)trigger.disabled=true;status('');try{await fn()}catch(e){status(errorText(e.message),'error')}finally{if(trigger)trigger.disabled=false}}
function addPoint(value=''){
  const rows=$('pointFields');if(rows.children.length>=12)return;
  const row=node('div',null,'point-row'),area=node('textarea');area.name='point';area.required=true;area.maxLength=300;area.value=value;
  const remove=button(L('移除','Remove'),()=>{row.remove();if(!rows.children.length)addPoint();relabel()},'secondary');
  row.append(area,remove);rows.append(row);relabel();
}
function relabel(){const rows=[...$('pointFields').children];rows.forEach((row,i)=>{const a=row.querySelector('textarea');a.placeholder=L('知识点 ','Learning point ')+(i+1)+' · Thesis statement';a.setAttribute('aria-label',L('知识点 ','Learning point ')+(i+1));row.querySelector('button').disabled=rows.length===1});$('addPoint').disabled=rows.length>=12}
$('addPoint').onclick=()=>addPoint();
$('selectAll').onclick=()=>{const fields=[...publishForm.querySelectorAll('[name=group]')];const next=!fields.every(x=>x.checked);fields.forEach(x=>x.checked=next)};
function renderSetup(){
  const admin=model.user.role==='admin';$('setup').hidden=!admin;
  if(admin){
    $('owner').replaceChildren(new Option(L('请选择教师账号','Select teacher'),''));
    for(const t of model.teachers)$('owner').append(new Option(t.display_name+'（'+t.username+'）',t.id));
    $('owner').value=model.course.teacher_id?String(model.course.teacher_id):'';
  }
  $('workspace').hidden=!model.course.teacher_id;
  $('courseLabel').textContent='AE · Advanced English'+(model.course.teacher_name?' · '+model.course.teacher_name:'');
}
function renderEnrollment(){
  const root=$('enrollmentFields');root.replaceChildren();
  for(const g of model.groups){const label=node('label',null,'enrollment-row'),input=node('input');input.name=g.group_code;input.type='number';input.min='1';input.max='200';input.placeholder=L('留空','Optional');input.value=g.enrollment??'';label.append(node('span',groupName(g.group_code)+' · '+L('人数','Enrollment')),input);root.append(label)}
}
function renderHistory(){
  const root=$('history');root.replaceChildren();
  if(!model.lessons.length){root.append(node('p',L('还没有课堂记录。发布知识点后，学生即可参与评价。','No lessons yet. Publish learning points to start collecting ratings.'),'muted'));return}
  for(const l of model.lessons){const row=node('div',null,'lesson-row'),info=node('div',null,'lesson-row-text');info.append(node('strong',groupName(l.group_code)+' · '+l.title+(l.baseline_id?' · '+L('复讲评价','Follow-up'):'')),node('small',fmt(l.created_at)+' · '+(l.closed_at?L('已结束','Closed'):L('收集中','Open'))+' · '+l.total+L(' 份评价',' ratings')));row.append(info,button(L('查看数据','View data'),()=>run(()=>loadSummary(l.id))));root.append(row)}
}
async function load(){
  const version=++requestVersion;
  const data=await api('?view=teacher&group='+encodeURIComponent($('historyGroup').value));
  if(version!==requestVersion)return;
  model=data;renderSetup();renderEnrollment();renderHistory();
  if(selected&&model.lessons.some(l=>l.id===selected))await loadSummary(selected);
  else{selected=null;$('summary').hidden=true;}
}
function stat(label,value){const e=node('div',null,'stat');e.append(node('small',label),node('strong',String(value)));return e}
function renderSummary(data){
  const root=$('summaryContent');root.replaceChildren();
  const header=node('div',null,'card-heading'),title=node('div',null,'summary-title');
  title.append(node('span',groupName(data.lesson.group_code)+' · '+fmt(data.lesson.created_at),'eyebrow'),node('h2',data.lesson.title));
  const tools=node('div',null,'button-row');tools.append(node('span',data.lesson.closed_at?L('已结束','Closed'):L('收集中','Open'),'tag'));
  tools.append(button(L('刷新','Refresh'),()=>run(()=>loadSummary(data.lesson.id))));
  if(!data.lesson.closed_at)tools.append(button(L('结束收集','Close ratings'),()=>run(async()=>{if(!confirm(L('确定结束该课次评价？学生将不再提交，历史统计保留。','Close this lesson? Existing ratings remain available.')))return;await api('',{action:'close',id:data.lesson.id});await load();status(L('已结束收集','Ratings closed'),'ok')})));
  header.append(title,tools);root.append(header);
  const stats=node('div',null,'stats-row');
  const levels=data.points.map(guidance);
  stats.append(stat(L('有效评价份数','Valid ratings'),data.total),stat(L('全组人数','Enrollment'),data.lesson.enrollment??L('未设置','Not set')),stat(L('建议优先复讲','Priority review'),levels.filter(p=>p.level==='review').length),stat(L('建议巩固','Reinforce'),levels.filter(p=>p.level==='reinforce').length));
  stats.children[2].classList.add('stat-review');
  stats.children[3].classList.add('stat-reinforce');
  root.append(stats);
  root.append(node('p',L('红色：明确未理解超过全组半数（无登记人数时按有效评价）。黄色：超过半数评价尚未完全理解。匿名评价份数不等于独立学生人数。','Red: more than half the enrolled group (or valid ratings if enrollment is unknown) marked not understood. Yellow: over half the ratings indicate incomplete understanding. Anonymous rating counts do not establish unique students.'),'muted'));
  if(data.lesson.enrollment&&data.total>data.lesson.enrollment)root.append(node('p',L('评价份数超过登记人数，请核实样本。','Rating count exceeds enrollment. Check the sample.'),'review'));
  for(const p of data.points){
    const section=node('section',null,'point-stat'),guide=guidance(p);
    const pointHeader=node('div',null,'point-heading');
    const label={review:L('优先复讲','Priority review'),reinforce:L('建议巩固','Reinforce'),ready:L('多数已理解','Mostly understood'),observe:L('继续观察','Monitor'),empty:L('暂无评价','No ratings')}[guide.level];
    pointHeader.append(node('h3',p.position+'. '+p.body),node('span',label,'guide-tag guide-'+guide.level));
    section.append(pointHeader);
    const bar=node('div',null,'stacked');bar.setAttribute('role','img');bar.setAttribute('aria-label',L('理解 ','Understood ')+p.understood+', '+L('部分理解 ','Partial ')+p.partial+', '+L('未理解 ','Not understood ')+p.not_understood);
    for(const [key,count] of [['understood',p.understood],['partial',p.partial],['not_understood',p.not_understood]]){const part=node('div',null,'bar-'+key);part.style.width=(p.responses?count/p.responses*100:0)+'%';bar.append(part)}
    const counts=node('div',null,'counts');counts.append(node('span',L('理解 ','Understood ')+p.understood,'understood'),node('span',L('部分理解 ','Partial ')+p.partial,'partial'),node('span',L('未理解 ','Not understood ')+p.not_understood,'not_understood'));
    section.append(bar,counts);
    const detail=p.responses?L('未理解：','Not understood: ')+p.respondent_percent+'% ('+p.not_understood+'/'+p.responses+')'+(data.lesson.enrollment?' · '+L('全组 ','Class ')+p.class_percent+'%':''):L('暂无评价，不能判断理解情况。','No ratings yet.');
    section.append(node('p',detail,'muted'));
    root.append(section);
  }
  const comments=node('section',null,'comments');comments.append(node('h3',L('学生补充问题','Student questions')));
  if(!data.comments.length)comments.append(node('p',L('暂无补充问题。','No additional questions.'),'muted'));
  for(const c of data.comments){const item=node('div',null,'comment');item.append(node('p',c.comment),node('small',fmt(c.created_at)));comments.append(item)}
  root.append(comments);$('summary').hidden=false;
}
async function loadSummary(id){
  const version=++summaryVersion;selected=id;
  const data=await api('?view=summary&id='+encodeURIComponent(id));
  if(version!==summaryVersion||selected!==id)return;
  renderSummary(data);
  const root=$('insights');root.replaceChildren(node('p',L('正在加载课堂分析…','Loading lesson insights…'),'muted'));
  try{
   const insights=await insightApi('?id='+encodeURIComponent(id));
   if(version!==summaryVersion||selected!==id)return;
   renderInsights(root,insights,{...data.lesson,points:data.points},{
    retest:id=>run(async()=>{if(!confirm(L('开启当前组二次评价？原课次数据将保留。','Open a follow-up for this group? Original data is retained.')))return;const r=await insightApi('',{action:'retest',id});selected=r.id;await load();status(L('二次评价已开放','Follow-up is open'),'ok')}),
    update:(id,st,body)=>run(async()=>{if(!confirm(L('确认公开此回应？','Publish this update publicly?')))return;await insightApi('',{action:'update',id,status:st,body});await loadSummary(id);status(L('回应已发布','Update published'),'ok')}),
    withdraw:id=>run(async()=>{if(!confirm(L('确认撤回公开回应？','Withdraw this public update?')))return;await insightApi('',{action:'withdraw',id});await loadSummary(id);status(L('回应已撤回','Update withdrawn'),'ok')})
   });
  }catch(e){if(version===summaryVersion&&selected===id)root.replaceChildren(node('p',errorText(e.message),'notice error'))}
}
ownerForm.onsubmit=e=>{e.preventDefault();run(async()=>{if(!confirm(L('确认将 AE 课程绑定到选中的已有教师账号？','Assign AE to this existing teacher account?')))return;await api('',{action:'assign_teacher',teacher_id:Number($('owner').value)});await load();status(L('课程绑定成功','Course assigned'),'ok')},ownerForm.querySelector('button'))};
enrollmentForm.onsubmit=e=>{e.preventDefault();const fields=new FormData(enrollmentForm);run(async()=>{await api('',{action:'enrollments',values:Object.fromEntries(['B','C','D'].map(g=>[g,fields.get(g)===''?null:Number(fields.get(g))]))});await load();status(L('小组人数已保存','Enrollment saved'),'ok')},enrollmentForm.querySelector('button'))};
publishForm.onsubmit=e=>{e.preventDefault();const values=new FormData(publishForm);const groups=values.getAll('group');if(!groups.length){status(L('请选择至少一个小组','Select at least one group'),'error');return}
  run(async()=>{if(!confirm(L('发布后将结束所选小组当前开放的课次，确认继续？','Publishing closes any active lesson for the selected groups. Continue?')))return;const result=await api('',{action:'publish',title:values.get('title'),groups,points:values.getAll('point')});publishForm.reset();$('pointFields').replaceChildren();addPoint();addPoint();$('historyGroup').value='';selected=result.lessons[0].id;await load();status(L('已发布至 ','Published to ')+groups.join(', '),'ok')},publishForm.querySelector('button[type=submit]'));
};
$('reload').onclick=()=>run(load,$('reload'));
$('historyGroup').onchange=()=>{selected=null;summaryVersion++;$('summary').hidden=true;run(load)};
addPoint();addPoint();run(load);
