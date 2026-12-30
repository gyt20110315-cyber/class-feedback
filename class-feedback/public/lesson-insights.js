import {L,groupName,errorText} from './lesson-language.js';
import {guidance} from './lesson-guidance.js';
const $=id=>document.getElementById(id);
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(txt,fn,cls='secondary')=>{const b=E('button',txt,cls);b.type='button';b.onclick=fn;return b};
const name=level=>({review:L('优先复讲','Priority review'),reinforce:L('建议巩固','Reinforce'),ready:L('多数已理解','Mostly understood'),observe:L('继续观察','Monitor'),empty:L('暂无评价','No ratings')})[level];
const updateName=status=>({received:L('已收到','Received'),planned:L('计划调整','Adjustment planned'),completed:L('已完成调整','Adjustment completed')})[status];
export async function insightApi(query='',data){
 const r=await fetch('/api/lesson-insights'+query,{cache:'no-store',credentials:'same-origin',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
 const d=await r.json();if(!r.ok)throw Error(errorText(d.error));return d;
}
const percent=(p)=>p?.responses?p.respondent_percent+'%':'—';
const line=(tag,txt,cls)=>E(tag,txt,cls);
function cell(row,tag,txt,cls){const x=E(tag,txt,cls);row.append(x);return x}
function table(heads){const wrap=E('div',null,'table-wrap'),t=E('table',null,'insight-table'),head=E('thead'),r=E('tr'),body=E('tbody');heads.forEach(h=>cell(r,'th',h));head.append(r);t.append(head,body);wrap.append(t);return {wrap,body}}
function section(title){const s=E('section',null,'insight-section');s.append(E('h3',title));return s}
function compare(d){
 const s=section(L('同一课堂 · 跨组对比','Same lesson · group comparison'));
 if(!d.publication_id)s.append(line('p',L('旧课次没有发布批次标识，仅展示当前组。新发布课次将自动关联。','Older lessons lack a publication ID. Only this group is shown. New publications are linked automatically.'),'muted'));
 s.append(line('p',L('色彩采用原有复讲规则；数值为有效评价中的明确未理解比例，每格附评价人数。','Colors follow the existing review rules. Values show the share of ratings marked not understood, with sample sizes.'),'muted'));
 const {wrap,body}=table([L('知识点','Learning point'),...d.groups.map(g=>groupName(g.group_code)+' · '+g.total+'/'+(g.enrollment??'—'))]);
 for(const p of d.groups[0]?.points||[]){
  const r=E('tr');cell(r,'th',p.body);
  for(const g of d.groups){
   const q=g.points.find(x=>x.position===p.position&&x.body===p.body);
   if(!q){cell(r,'td','—');continue}
   const level=guidance(q).level,x=cell(r,'td',null,'heat guide-'+level);
   x.append(E('strong',percent(q)),E('small',q.not_understood+'/'+q.responses+' · '+name(level)));
   if(g.enrollment&&q.responses)x.append(E('small',L('全组 ','Class ')+q.class_percent+'%'));
   if(g.enrollment&&g.total>g.enrollment)x.append(E('small',L('样本超额','Sample exceeds enrollment')));
  }
  body.append(r);
 }
 s.append(wrap);return s;
}
function plan(current){
 const s=section(L('下一节课教学建议','Next lesson teaching plan'));
 const order=['review','reinforce','observe','ready','empty'];
 const tips={review:L('优先复讲并增加一个完整示例。','Review first and add a worked example.'),reinforce:L('安排短练习或补充例子。','Add a short practice activity or example.'),observe:L('继续收集反馈。','Collect more feedback.'),ready:L('可继续推进，结合参与度判断。','Proceed while considering participation.'),empty:L('等待评价，暂不作判断。','Wait for ratings before drawing conclusions.')};
 for(const level of order){
  const list=current.points.filter(p=>guidance(p).level===level);if(!list.length)continue;
  const box=E('div',null,'plan-row guide-'+level);box.append(E('strong',name(level)),E('p',tips[level]));
  const ul=E('ul');for(const p of list)ul.append(E('li',p.body+' · '+L('未理解 ','Not understood ')+p.not_understood+'/'+p.responses));box.append(ul);s.append(box);
 }
 return s;
}
function follow(d,current,actions){
 const s=section(L('复讲效果追踪','Follow-up review'));
 if(d.followup&&d.baseline){
  s.append(line('p',L('复讲前后为独立匿名评价样本，不能证明同一学生的变化。比例均以有效评价为分母。','Before and after are independent anonymous samples. Changes cannot establish individual improvement. Percentages use valid ratings.'),'muted'));
  const {wrap,body}=table([L('知识点','Learning point'),L('复讲前','Before')+' · n='+d.baseline.total,L('复讲后','After')+' · n='+d.followup.total,L('差值（百分点）','Change (pp)')]);
  for(const p of d.baseline.points){const q=d.followup.points.find(x=>x.position===p.position&&x.body===p.body),r=E('tr');cell(r,'th',p.body);cell(r,'td',percent(p));cell(r,'td',percent(q));const delta=p.responses&&q?.responses?Math.round((q.respondent_percent-p.respondent_percent)*10)/10:null;cell(r,'td',delta===null?'—':(delta>0?'+':'')+delta);body.append(r)}s.append(wrap);
  if(!d.followup.closed_at)s.append(E('p',L('复讲评价仍在收集，数据可能变化。','Follow-up ratings are still being collected.')));
 }else{
  s.append(line('p',L('复讲后复制原知识点，为当前组创建独立评价。原记录保留。','After reviewing, repeat the same learning points for this group. Original ratings are retained.'),'muted'));
  const b=btn(L('已复讲 · 开启二次评价','Reviewed · open follow-up'),()=>actions.retest(current.id),'primary');b.disabled=!d.can_retest;s.append(b);
  if(!d.can_retest)s.append(line('p',L('先结束本课次收集，再开启二次评价。','Close this lesson before opening the follow-up.'),'muted'));
 }return s;
}
function response(d,current,actions){
 const s=section(L('老师的回应','Teacher update'));
 s.append(line('p',L('仅发布给该课程及小组的学生入口（无需登录，任何能选择该组的人均可看到）。勿包含姓名、个人反馈或其他私人信息。','Published on the student page for this course and group. Anyone who selects this group can read it. Do not include names, private feedback or personal information.'),'muted'));
 const form=E('form',null,'update-form'),label=E('label',L('进展','Progress')),select=E('select');
 for(const st of ['received','planned','completed'])select.append(new Option(updateName(st),st));select.value=d.update?.status||'received';label.append(select);
 const area=E('textarea');area.required=true;area.maxLength=1000;area.value=d.update?.body||'';area.placeholder=L('例如：下节课增加两个写作示例。','Example: I will add two writing examples next lesson.');area.setAttribute('aria-label',L('公开回应','Public update'));
 const actionsRow=E('div',null,'button-row'),save=E('button',L('发布 / 更新回应','Publish / update'),'primary');save.type='submit';actionsRow.append(save);
 if(d.update)actionsRow.append(btn(L('撤回回应','Withdraw update'),()=>actions.withdraw(current.id)));
 form.append(label,area,actionsRow);form.onsubmit=e=>{e.preventDefault();actions.update(current.id,select.value,area.value)};s.append(form);return s;
}
export function renderInsights(root,d,current,actions){
 root.replaceChildren(compare(d),plan(current),follow(d,current,actions),response(d,current,actions));
}
export function renderUpdates(root,updates){
 root.replaceChildren();root.hidden=false;
 root.append(E('h2',L('老师的回应','Teacher updates')));
 if(!updates.length){root.append(line('p',L('暂无教师回应。','No updates yet.'),'muted'));return}
 for(const u of updates){const box=E('article',null,'teacher-update');box.append(E('strong',u.title),E('span',updateName(u.status),'tag'),E('p',u.body),E('small',u.updated_at+' UTC'));root.append(box)}
}
