import {guidance} from './lesson-guidance.js';
const $=id=>document.getElementById(id);
const publishForm=$('publishForm'),ownerForm=$('ownerForm'),enrollmentForm=$('enrollmentForm');
let model=null,selected=null,requestVersion=0,summaryVersion=0;
function node(tag,value,cls){const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e}
function button(label,fn,cls='secondary'){const b=node('button',label,cls);b.type='button';b.addEventListener('click',fn);return b}
function status(message,kind=''){const e=$('teacherNotice');e.textContent=message;e.className='notice '+kind}
const fmt=s=>s?new Date(s.replace(' ','T')+'Z').toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'';
async function api(query='',data){
  const r=await fetch('/api/lessons'+query,{cache:'no-store',credentials:'same-origin',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const d=await r.json().catch(()=>({error:'服务返回异常'}));
  if(r.status===401)throw Error('请先返回教师后台登录');
  if(!r.ok)throw Error(d.error||'请求失败');return d;
}
async function run(fn,trigger){if(trigger)trigger.disabled=true;status('');try{await fn()}catch(e){status(e.message,'error')}finally{if(trigger)trigger.disabled=false}}
function addPoint(value=''){
  const rows=$('pointFields');if(rows.children.length>=12)return;
  const row=node('div',null,'point-row'),area=node('textarea');area.name='point';area.required=true;area.maxLength=300;area.value=value;
  const remove=button('移除',()=>{row.remove();if(!rows.children.length)addPoint();relabel()},'secondary');
  row.append(area,remove);rows.append(row);relabel();
}
function relabel(){const rows=[...$('pointFields').children];rows.forEach((row,i)=>{const a=row.querySelector('textarea');a.placeholder='知识点 '+(i+1)+'：例如 Thesis statement';a.setAttribute('aria-label','知识点 '+(i+1));row.querySelector('button').disabled=rows.length===1});$('addPoint').disabled=rows.length>=12}
$('addPoint').onclick=()=>addPoint();
function renderSetup(){
  const admin=model.user.role==='admin';$('setup').hidden=!admin;
  if(admin){
    $('owner').replaceChildren(new Option('请选择教师账号',''));
    for(const t of model.teachers)$('owner').append(new Option(t.display_name+'（'+t.username+'）',t.id));
    $('owner').value=model.course.teacher_id?String(model.course.teacher_id):'';
  }
  $('workspace').hidden=!model.course.teacher_id;
  $('courseLabel').textContent='AE · Advanced English'+(model.course.teacher_name?' · '+model.course.teacher_name:'');
}
function renderEnrollment(){
  const root=$('enrollmentFields');root.replaceChildren();
  for(const g of model.groups){const label=node('label',null,'enrollment-row'),input=node('input');input.name=g.group_code;input.type='number';input.min='1';input.max='200';input.placeholder='留空';input.value=g.enrollment??'';label.append(node('span',g.group_code+' 组人数'),input);root.append(label)}
}
function renderHistory(){
  const root=$('history');root.replaceChildren();
  if(!model.lessons.length){root.append(node('p','还没有课堂记录。发布知识点后，学生即可参与评价。','muted'));return}
  for(const l of model.lessons){const row=node('div',null,'lesson-row'),info=node('div',null,'lesson-row-text');info.append(node('strong',l.group_code+' 组 · '+l.title),node('small',fmt(l.created_at)+' · '+(l.closed_at?'已结束':'收集中')+' · '+l.total+' 份评价'));row.append(info,button('查看数据',()=>run(()=>loadSummary(l.id))));root.append(row)}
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
  title.append(node('span',data.lesson.group_code+' 组 · '+fmt(data.lesson.created_at),'eyebrow'),node('h2',data.lesson.title));
  const tools=node('div',null,'button-row');tools.append(node('span',data.lesson.closed_at?'已结束':'收集中','tag'));
  tools.append(button('刷新',()=>run(()=>loadSummary(data.lesson.id))));
  if(!data.lesson.closed_at)tools.append(button('结束收集',()=>run(async()=>{if(!confirm('确定结束该课次评价？学生将不再提交，历史统计保留。'))return;await api('',{action:'close',id:data.lesson.id});await load();status('已结束收集','ok')})));
  header.append(title,tools);root.append(header);
  const stats=node('div',null,'stats-row');
  const levels=data.points.map(guidance);
  stats.append(stat('有效评价份数',data.total),stat('全组人数',data.lesson.enrollment??'未设置'),stat('建议优先复讲',levels.filter(p=>p.level==='review').length),stat('建议巩固',levels.filter(p=>p.level==='reinforce').length));
  stats.children[2].classList.add('stat-review');
  stats.children[3].classList.add('stat-reinforce');
  root.append(stats);
  if(data.lesson.enrollment)root.append(node('p','复讲提示基于发布时的全组人数：明确未理解人数超过全组 50% 才触发。未参与者不视为已理解。参与度 '+data.total+'/'+data.lesson.enrollment+'。','muted'));
  else root.append(node('p','未设置全组人数；复讲提示仅基于有效参与者中明确未理解的比例，不代表整个班级。','muted'));
  root.append(node('p','巩固提示：未触发优先复讲时，如果超过半数有效参与者选择部分理解或未理解，显示黄色建议。绿色仅表示多数参与者理解；无评价或恰好各半时继续观察。','muted'));
  if(data.lesson.enrollment&&data.total>data.lesson.enrollment)root.append(node('p','评价份数超过登记人数，请核实样本。匿名浏览器凭证不能保证每份代表不同学生。','review'));
  else root.append(node('p','匿名评价以浏览器课次凭证去重，份数不保证等于独立学生人数。','muted'));
  for(const p of data.points){
    const section=node('section',null,'point-stat'),guide=guidance(p);
    const pointHeader=node('div',null,'point-heading');
    const label={review:'优先复讲',reinforce:'建议巩固',ready:'多数已理解',observe:'继续观察',empty:'暂无评价'}[guide.level];
    pointHeader.append(node('h3',p.position+'. '+p.body),node('span',label,'guide-tag guide-'+guide.level));
    section.append(pointHeader);
    const bar=node('div',null,'stacked');bar.setAttribute('role','img');bar.setAttribute('aria-label','理解 '+p.understood+'，部分理解 '+p.partial+'，未理解 '+p.not_understood);
    for(const [key,count] of [['understood',p.understood],['partial',p.partial],['not_understood',p.not_understood]]){const part=node('div',null,'bar-'+key);part.style.width=(p.responses?count/p.responses*100:0)+'%';bar.append(part)}
    const counts=node('div',null,'counts');counts.append(node('span','理解 '+p.understood,'understood'),node('span','部分理解 '+p.partial,'partial'),node('span','未理解 '+p.not_understood,'not_understood'));
    section.append(bar,counts);
    const detail=p.responses?'未理解：'+p.respondent_percent+'%（'+p.not_understood+'/'+p.responses+' 份评价）'+(data.lesson.enrollment?' · 占全组 '+p.class_percent+'%（'+p.not_understood+'/'+data.lesson.enrollment+'）':''):'暂无评价，不能判断理解情况。';
    section.append(node('p',detail,'muted'));
    if(guide.level==='review')section.append(node('p','建议下节课优先复讲：明确未理解比例超过 '+(data.lesson.enrollment?'全组人数':'有效评价份数')+'的 50%。','review'));
    else if(guide.level==='reinforce')section.append(node('p','建议巩固：'+guide.uncertainPercent+'% 的参与者尚未完全理解（'+(p.partial+p.not_understood)+'/'+p.responses+' 份评价），建议补充例题或简短复习。','reinforce'));
    else if(guide.level==='ready')section.append(node('p','多数参与者表示理解，可结合参与度继续推进。','ready'));
    else if(guide.level==='observe')section.append(node('p','理解与尚未完全理解的评价各占一半，建议继续观察或收集评价。','observe'));
    root.append(section);
  }
  const comments=node('section',null,'comments');comments.append(node('h3','学生补充问题'));
  if(!data.comments.length)comments.append(node('p','暂无补充问题。','muted'));
  for(const c of data.comments){const item=node('div',null,'comment');item.append(node('p',c.comment),node('small',fmt(c.created_at)));comments.append(item)}
  root.append(comments);$('summary').hidden=false;
}
async function loadSummary(id){
  const version=++summaryVersion;selected=id;
  const data=await api('?view=summary&id='+encodeURIComponent(id));
  if(version===summaryVersion&&selected===id)renderSummary(data);
}
ownerForm.onsubmit=e=>{e.preventDefault();run(async()=>{if(!confirm('确认将 AE 课程绑定到选中的已有教师账号？'))return;await api('',{action:'assign_teacher',teacher_id:Number($('owner').value)});await load();status('课程绑定成功','ok')},ownerForm.querySelector('button'))};
enrollmentForm.onsubmit=e=>{e.preventDefault();const fields=new FormData(enrollmentForm);run(async()=>{await api('',{action:'enrollments',values:Object.fromEntries(['B','C','D'].map(g=>[g,fields.get(g)===''?null:Number(fields.get(g))]))});await load();status('小组人数已保存','ok')},enrollmentForm.querySelector('button'))};
publishForm.onsubmit=e=>{e.preventDefault();const values=new FormData(publishForm);const groups=values.getAll('group');if(!groups.length){status('请选择至少一个小组','error');return}
  run(async()=>{const result=await api('',{action:'publish',title:values.get('title'),groups,points:values.getAll('point')});publishForm.reset();$('pointFields').replaceChildren();addPoint();addPoint();$('historyGroup').value='';selected=result.lessons[0].id;await load();status('已发布至 '+groups.join('、')+' 组','ok')},publishForm.querySelector('button[type=submit]'));
};
$('reload').onclick=()=>run(load,$('reload'));
$('historyGroup').onchange=()=>{selected=null;summaryVersion++;$('summary').hidden=true;run(load)};
addPoint();addPoint();run(load);
