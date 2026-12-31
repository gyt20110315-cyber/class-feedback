const $=id=>document.getElementById(id);
const labels={pending:'待处理',processing:'处理中',completed:'已完成'};
const L=(zh,en)=>window.EchoLanguage?.L(zh,en)??zh;
const batchSelection=new Map();
let pageItems=[],batchBusy=false;
async function v31(query='',data){const r=await fetch('/api/v31'+query,{credentials:'same-origin',cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});const d=await r.json();if(!r.ok){if(r.status===401)showLogin();throw Error(d.error||L('请求失败','Request failed'))}return d}
function selectionState(){if(!$('v31Selected'))return;$('v31Selected').textContent=L('已选 ','Selected ')+batchSelection.size+' / 20';$('v31Batch').disabled=batchBusy||!batchSelection.size;for(const c of document.querySelectorAll('.v31-select')){c.checked=batchSelection.has(Number(c.value));c.disabled=batchBusy||(!c.checked&&batchSelection.size>=20)}$('v31Select').disabled=batchBusy||!pageItems.length}
function resetSelection(){batchSelection.clear();pageItems=[];selectionState()}
if($('v31Select')){
 $('v31Select').onclick=()=>{if(batchSelection.size)batchSelection.clear();else for(const f of pageItems.slice(0,20))batchSelection.set(f.id,f.status);selectionState()};
 $('v31Batch').onclick=()=>run(async()=>{if(batchBusy||!batchSelection.size)return;const items=[...batchSelection].map(([id,status])=>({id,status}));if(!confirm(L('确认批量更新 '+items.length+' 条反馈的状态？','Update the status of '+items.length+' selected feedback items?')))return;batchBusy=true;selectionState();try{await v31('',{action:'batch_status',items,status:$('v31BatchState').value});await load();$('notice').textContent=L('批量更新成功','Batch update complete')}catch(e){await load();throw e}finally{batchBusy=false;selectionState()}});
}
let user=null,page=1,view='feedback',teachers=[],selected=null,loadVersion=0;
const el=(tag,value,cls)=>{const node=document.createElement(tag);if(value!=null)node.textContent=value;if(cls)node.className=cls;return node};
const button=(text,fn,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const fmt=s=>{if(!s)return '—';const d=new Date(s.replace(' ','T')+'Z');return isNaN(d)?s:d.toLocaleString(window.EchoLanguage?.lang==='en'?'en-GB':'zh-CN',{timeZone:'Asia/Shanghai',hour12:false})};
async function api(query='',data){
 const res=await fetch('/api/admin'+query,{credentials:'same-origin',cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
 const body=await res.json().catch(()=>({error:'接口返回异常，请检查 Cloudflare Access 和数据库配置'}));
 if(!res.ok){if(res.status===401&&user){user=null;showLogin()}throw Error(body.error||'请求失败')}return body;
}
function showLogin(){resetSelection();user=null;loadVersion++;$('login').hidden=false;$('dashboard').hidden=true;if($('detail').open)$('detail').close();$('list').replaceChildren();$('teachers').replaceChildren();$('detailContent').replaceChildren();$('password').textContent='';$('credential').hidden=true;}
function showDashboard(){ $('login').hidden=true;$('dashboard').hidden=false;$('name').textContent=user.display_name;$('role').textContent=user.role==='admin'?'管理员':'教师';$('initial').textContent=user.display_name[0]||'教';$('teacherNav').hidden=user.role!=='admin';$('v311RecipientFilter').hidden=user.role!=='admin';$('v311RecipientFilter').value='';view='feedback';switchView('feedback');}
async function run(fn,target='notice'){try{$(target).textContent='';await fn()}catch(e){$(target).textContent=e.message}}
$('loginForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,b=form.querySelector('button');b.disabled=true;await run(async()=>{user=(await api('',{action:'login',...Object.fromEntries(new FormData(form))})).user;form.reset();showDashboard()},'loginMessage');b.disabled=false};
$('logout').onclick=()=>run(async()=>{await api('',{action:'logout'});showLogin()});
$('refresh').onclick=()=>run(()=>view==='feedback'?load():loadTeachers());
$('feedbackNav').onclick=()=>switchView('feedback');$('teacherNav').onclick=()=>switchView('teachers');
function switchView(v){view=v;$('feedbackView').hidden=v!=='feedback';$('teacherView').hidden=v!=='teachers';$('feedbackNav').classList.toggle('selected',v==='feedback');$('teacherNav').classList.toggle('selected',v==='teachers');$('heading').textContent=v==='feedback'?'反馈管理':'教师账号';run(()=>v==='feedback'?load():loadTeachers())}
$('filter').onsubmit=e=>{e.preventDefault();page=1;run(load)};$('prev').onclick=()=>{page=Math.max(1,page-1);run(load)};$('next').onclick=()=>{page++;run(load)};
function cell(row,text){const td=el('td',text);row.append(td);return td}
function empty(tbody,span,text){const row=el('tr'),td=cell(row,text);td.colSpan=span;td.className='empty';tbody.append(row)}
async function load(){
 const version=++loadVersion;resetSelection();
 const q=new URLSearchParams({page:String(page),q:$('query').value,status:$('filterStatus').value,category:$('v31Category')?.value||'',subject:$('v31Subject')?.value||'',days:$('v31Days')?.value||'0',priority:$('v31Priority')?.checked?'1':'0',recipient:user.role==='admin'?$('v311RecipientFilter').value:''});
 const d=await api('?'+q);
 if(version!==loadVersion||!user||view!=='feedback')return;
 for(const k of ['total','pending','processing','completed'])$(k).textContent=d.stats[k];
 const tbody=$('list');tbody.replaceChildren();pageItems=d.feedback;
 if(!d.feedback.length)empty(tbody,5,'没有符合条件的反馈');
 for(const f of d.feedback){const row=el('tr'),first=cell(row);const check=el('input');check.type='checkbox';check.className='v31-select';check.value=f.id;check.setAttribute('aria-label',L('选择反馈 ','Select feedback ')+f.id);check.onchange=()=>{if(check.checked&&batchSelection.size<20)batchSelection.set(f.id,f.status);else batchSelection.delete(f.id);selectionState()};first.append(check);first.append(el('strong',f.subject||(window.EchoLanguage?.category(f.category)??f.category)),el('p',f.message,'snippet'));cell(row,f.recipient_is_admin?L('管理员专属','Administrator only'):f.teacher_name||(window.EchoLanguage?.t('未分配')??'未分配'));cell(row).append(el('span',labels[f.status]||f.status,'tag '+f.status));cell(row,fmt(f.created_at));cell(row).append(button('详情',()=>run(()=>detail(f.id))));tbody.append(row)}
 selectionState();$('pageInfo').textContent='共 '+d.count+' 条 · 第 '+d.page+' 页';$('prev').disabled=page<=1;$('next').disabled=page*d.limit>=d.count;
}
async function loadTeachers(){
 const d=await api('?view=teachers');teachers=d.teachers;
 if(view!=='teachers'||!user)return;
 const tbody=$('teachers');tbody.replaceChildren();
 for(const t of teachers){const row=el('tr');cell(row,t.display_name);cell(row,t.username);cell(row,t.role==='admin'?'管理员':'教师');cell(row,t.active?'启用':'已停用');const actions=cell(row);actions.className='row-actions';if(t.role==='teacher'){actions.append(button(t.active?'停用':'启用',()=>run(async()=>{if(!confirm('确定变更账号状态？该教师的现有登录会话将失效。'))return;await api('',{action:'set_active',id:t.id,active:!t.active});await loadTeachers()})),button('重置密码',()=>run(async()=>{if(!confirm('确定重置密码？旧密码及会话将失效。'))return;const r=await api('',{action:'reset_password',id:t.id});credential(r.password)})))}tbody.append(row)}
}
function credential(p){$('password').textContent=p;$('credential').hidden=false;$('credential').scrollIntoView({behavior:'smooth'})}
$('copyPassword').onclick=()=>run(async()=>{await navigator.clipboard.writeText($('password').textContent);$('notice').textContent='密码已复制'});
$('hidePassword').onclick=()=>{$('password').textContent='';$('credential').hidden=true};
$('teacherForm').onsubmit=e=>{e.preventDefault();const form=e.currentTarget;run(async()=>{const d=await api('',{action:'create_teacher',...Object.fromEntries(new FormData(form))});form.reset();credential(d.password);await loadTeachers()})};
$('closeDetail').onclick=()=>$('detail').close();$('detail').onclose=()=>{$('detailContent').replaceChildren();selected=null};
function select(options,value){const s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o)}s.value=value;return s}
function templateControls(area,section){
 const tools=el('div',null,'v31-controls'),picker=el('select'),name=el('input'),message=el('small');name.placeholder=L('模板名称','Template name');name.maxLength=80;picker.setAttribute('aria-label',L('回复模板','Reply templates'));let templates=[];
 const refresh=async()=>{const d=await v31('?view=templates');templates=d.templates;picker.replaceChildren(new Option(L('选择回复模板','Choose a reply template'),''),...templates.map(t=>new Option(t.title,t.id)))};
 const task=fn=>run(fn,'detailMessage');
 tools.append(picker,button(L('加载模板','Use template'),()=>{const t=templates.find(x=>String(x.id)===picker.value);if(t&&(!area.value||confirm(L('替换当前回复草稿？','Replace current reply draft?'))))area.value=t.body}),name,button(L('保存为模板','Save as template'),()=>task(async()=>{if(templates.some(t=>t.title===name.value.trim())&&!confirm(L('覆盖同名模板？','Overwrite same-name template?')))return;await v31('',{action:'save_template',title:name.value,body:area.value});await refresh();name.value='';message.textContent=L('模板已保存','Template saved')})),button(L('删除模板','Delete template'),()=>task(async()=>{if(!picker.value||!confirm(L('删除所选模板？','Delete selected template?')))return;await v31('',{action:'delete_template',id:Number(picker.value)});await refresh()})),message);
 section.append(tools);refresh().catch(e=>{message.textContent=e.message});
}
function thread(title,items,action,enabled=true){const section=el('section',null,'thread');section.append(el('h2',title));if(!items.length)section.append(el('p','暂无记录','muted'));for(const item of items){const p=el('div',null,'entry');p.append(el('small',[item.display_name,fmt(item.created_at)].filter(Boolean).join(' · ')),el('p',item.body));section.append(p)}
 if(enabled){const targetId=selected;const area=el('textarea');area.maxLength=2000;area.placeholder=action==='note'?'仅后台可见':'学生可凭查询码查看';area.setAttribute('aria-label',title);const send=button(action==='note'?'添加备注':'发送回复',()=>run(async()=>{send.disabled=true;try{await api('',{action,id:targetId,body:area.value});if(selected===targetId)await detail(targetId,false);$('detailMessage').textContent='已保存'}finally{send.disabled=false}},'detailMessage'),'primary');section.append(area);if(action==='reply')templateControls(area,section);section.append(send)}
 else section.append(el('p','历史反馈未生成查询凭证，暂不能发送可见回复。','muted'));return section}
async function detail(id,open=true){
 const d=await api('?view=detail&id='+id);
 if(user.role==='admin')teachers=(await api('?view=teachers')).teachers;
 selected=id;const f=d.feedback,root=$('detailContent');root.replaceChildren();$('detailMessage').textContent='';
 root.append(el('p',[(window.EchoLanguage?.category(f.category)??f.category),f.subject,fmt(f.created_at)].filter(Boolean).join(' · '),'muted'),el('div',f.message,'detail-body'));
 const actions=el('div',null,'detail-actions'),state=select(Object.entries(labels),f.status);actions.append(el('span','状态'),state,button('更新状态',()=>run(async()=>{await api('',{action:'status',id,status:state.value});await detail(id,false);await load();$('detailMessage').textContent='状态已更新'},'detailMessage')));
 if(user.role==='admin'&&f.recipient_is_admin){actions.append(el('span',L('管理员专属反馈 · 不可转发给教师','Administrator-only feedback · cannot assign to teachers')))}
 if(user.role==='admin'&&!f.recipient_is_admin){const options=[['','未分配'],...teachers.filter(x=>x.role==='teacher'&&(x.active||x.id===f.teacher_id)).map(x=>[String(x.id),x.display_name+(x.active?'':(window.EchoLanguage?.L('（停用）',' (disabled)')??'（停用）'))])];const assign=select(options,String(f.teacher_id||''));actions.append(el('span','负责人'),assign,button('分配',()=>run(async()=>{await api('',{action:'assign',id,teacher_id:assign.value?Number(assign.value):null});await detail(id,false);await load();$('detailMessage').textContent='分配已更新'},'detailMessage')))}
 root.append(actions,thread('内部备注（学生不可见）',d.notes,'note'),thread('学生可见回复',d.replies,'reply',Boolean(f.can_reply)));
 if(open&&!$('detail').open)$('detail').showModal();
}
(async()=>{try{user=(await api('?view=me')).user;showDashboard()}catch{showLogin()}})();
