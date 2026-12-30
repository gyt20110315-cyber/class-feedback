const $=id=>document.getElementById(id);
const labels={pending:'待处理',processing:'处理中',completed:'已完成'};
let user=null,page=1,view='feedback',teachers=[],selected=null,loadVersion=0;
const el=(tag,value,cls)=>{const node=document.createElement(tag);if(value!=null)node.textContent=value;if(cls)node.className=cls;return node};
const button=(text,fn,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const fmt=s=>{if(!s)return '—';const d=new Date(s.replace(' ','T')+'Z');return isNaN(d)?s:d.toLocaleString(window.EchoLanguage?.lang==='en'?'en-GB':'zh-CN',{timeZone:'Asia/Shanghai',hour12:false})};
async function api(query='',data){
 const res=await fetch('/api/admin'+query,{credentials:'same-origin',cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
 const body=await res.json().catch(()=>({error:'接口返回异常，请检查 Cloudflare Access 和数据库配置'}));
 if(!res.ok){if(res.status===401&&user){user=null;showLogin()}throw Error(body.error||'请求失败')}return body;
}
function showLogin(){user=null;loadVersion++;$('login').hidden=false;$('dashboard').hidden=true;if($('detail').open)$('detail').close();$('list').replaceChildren();$('teachers').replaceChildren();$('detailContent').replaceChildren();$('password').textContent='';$('credential').hidden=true;}
function showDashboard(){ $('login').hidden=true;$('dashboard').hidden=false;$('name').textContent=user.display_name;$('role').textContent=user.role==='admin'?'管理员':'教师';$('initial').textContent=user.display_name[0]||'教';$('teacherNav').hidden=user.role!=='admin';view='feedback';switchView('feedback');}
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
 const version=++loadVersion;
 const q=new URLSearchParams({page:String(page),q:$('query').value,status:$('filterStatus').value});
 const d=await api('?'+q);
 if(version!==loadVersion||!user||view!=='feedback')return;
 for(const k of ['total','pending','processing','completed'])$(k).textContent=d.stats[k];
 const tbody=$('list');tbody.replaceChildren();
 if(!d.feedback.length)empty(tbody,5,'没有符合条件的反馈');
 for(const f of d.feedback){const row=el('tr'),first=cell(row);first.append(el('strong',f.subject||(window.EchoLanguage?.category(f.category)??f.category)),el('p',f.message,'snippet'));cell(row,f.teacher_name||(window.EchoLanguage?.t('未分配')??'未分配'));cell(row).append(el('span',labels[f.status]||f.status,'tag '+f.status));cell(row,fmt(f.created_at));cell(row).append(button('详情',()=>run(()=>detail(f.id))));tbody.append(row)}
 $('pageInfo').textContent='共 '+d.count+' 条 · 第 '+d.page+' 页';$('prev').disabled=page<=1;$('next').disabled=page*d.limit>=d.count;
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
function thread(title,items,action,enabled=true){const section=el('section',null,'thread');section.append(el('h2',title));if(!items.length)section.append(el('p','暂无记录','muted'));for(const item of items){const p=el('div',null,'entry');p.append(el('small',[item.display_name,fmt(item.created_at)].filter(Boolean).join(' · ')),el('p',item.body));section.append(p)}
 if(enabled){const area=el('textarea');area.maxLength=2000;area.placeholder=action==='note'?'仅后台可见':'学生可凭查询码查看';area.setAttribute('aria-label',title);const send=button(action==='note'?'添加备注':'发送回复',()=>run(async()=>{send.disabled=true;try{await api('',{action,id:selected,body:area.value});await detail(selected,false);$('detailMessage').textContent='已保存'}finally{send.disabled=false}},'detailMessage'),'primary');section.append(area,send)}
 else section.append(el('p','历史反馈未生成查询凭证，暂不能发送可见回复。','muted'));return section}
async function detail(id,open=true){
 const d=await api('?view=detail&id='+id);
 if(user.role==='admin')teachers=(await api('?view=teachers')).teachers;
 selected=id;const f=d.feedback,root=$('detailContent');root.replaceChildren();$('detailMessage').textContent='';
 root.append(el('p',[(window.EchoLanguage?.category(f.category)??f.category),f.subject,fmt(f.created_at)].filter(Boolean).join(' · '),'muted'),el('div',f.message,'detail-body'));
 const actions=el('div',null,'detail-actions'),state=select(Object.entries(labels),f.status);actions.append(el('span','状态'),state,button('更新状态',()=>run(async()=>{await api('',{action:'status',id,status:state.value});await detail(id,false);await load();$('detailMessage').textContent='状态已更新'},'detailMessage')));
 if(user.role==='admin'){const options=[['','未分配'],...teachers.filter(x=>x.role==='teacher'&&(x.active||x.id===f.teacher_id)).map(x=>[String(x.id),x.display_name+(x.active?'':(window.EchoLanguage?.L('（停用）',' (disabled)')??'（停用）'))])];const assign=select(options,String(f.teacher_id||''));actions.append(el('span','负责人'),assign,button('分配',()=>run(async()=>{await api('',{action:'assign',id,teacher_id:assign.value?Number(assign.value):null});await detail(id,false);await load();$('detailMessage').textContent='分配已更新'},'detailMessage')))}
 root.append(actions,thread('内部备注（学生不可见）',d.notes,'note'),thread('学生可见回复',d.replies,'reply',Boolean(f.can_reply)));
 if(open&&!$('detail').open)$('detail').showModal();
}
(async()=>{try{user=(await api('?view=me')).user;showDashboard()}catch{showLogin()}})();
