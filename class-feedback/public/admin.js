import {operations} from './echo-operations.js?v=320';
import {renderOverview} from './echo-overview.js?v=317';
import {collectFeedbackSelection,applyStatusBatches} from './echo-batch.js?v=313';
const $=id=>document.getElementById(id);
const labels={pending:'待处理',processing:'处理中',completed:'已完成'};
const L=(zh,en)=>window.EchoLanguage?.L(zh,en)??zh;
const batchSelection=new Map();
let pageItems=[],batchBusy=false,listBusy=false,activeQuery='',activeCount=0,activeLimit=30;
async function v31(query='',data){const r=await fetch('/api/v31'+query,{credentials:'same-origin',cache:'no-store',...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});const d=await r.json();if(!r.ok){if(r.status===401)showLogin();const error=Error(d.error||L('请求失败','Request failed'));error.status=r.status;throw error}return d}
function filterQuery(){return new URLSearchParams({q:$('query').value,status:$('filterStatus').value,category:$('v31Category')?.value||'',subject:$('v31Subject')?.value||'',days:$('v31Days')?.value||'0',priority:$('v31Priority')?.checked?'1':'0',recipient:user?.role==='admin'?$('v311RecipientFilter').value:''}).toString()}
function staleFilters(){return !!activeQuery&&filterQuery()!==activeQuery}
function selectionState(){
 if(!$('v31Selected'))return;
 const unavailable=batchBusy||listBusy||staleFilters()||!activeQuery;
 $('v31Selected').textContent=staleFilters()?L('筛选已修改，请点击搜索。','Filters changed. Click Search.') : L('已选 ','Selected ')+batchSelection.size+' / '+activeCount;
 $('v31Batch').disabled=unavailable||!batchSelection.size;$('v31ClearSelection').disabled=unavailable||!batchSelection.size;
 for(const c of document.querySelectorAll('.v31-select')){c.checked=batchSelection.has(Number(c.value));c.disabled=unavailable}
 const allPage=pageItems.length>0&&pageItems.every(f=>batchSelection.has(f.id));
 $('v31Select').textContent=allPage?L('取消本页全选','Deselect this page'):L('全选本页','Select this page');$('v31Select').disabled=unavailable||!pageItems.length;
 $('v31SelectAll').disabled=unavailable||!activeCount||batchSelection.size===activeCount;
 $('v31BatchState').disabled=batchBusy||listBusy;
 for(const c of $('filter').querySelectorAll('input,select,button'))c.disabled=batchBusy;
 for(const id of ['refresh','feedbackNav','teacherNav','monitorNav','logout'])$(id).disabled=batchBusy;
 $('prev').disabled=batchBusy||listBusy||staleFilters()||page<=1;$('next').disabled=batchBusy||listBusy||staleFilters()||page*activeLimit>=activeCount;
}
function resetSelection(){batchSelection.clear();pageItems=[];activeQuery='';activeCount=0;selectionState()}
if($('v31Select')){
 $('v31Select').onclick=()=>{if(batchBusy||listBusy||staleFilters())return;const all=pageItems.every(f=>batchSelection.has(f.id));for(const f of pageItems){if(all)batchSelection.delete(f.id);else batchSelection.set(f.id,f.status)}selectionState()};
 $('v31ClearSelection').onclick=()=>{if(batchBusy||listBusy)return;batchSelection.clear();selectionState()};
 $('v31SelectAll').onclick=()=>run(async()=>{
  if(batchBusy||listBusy||!activeQuery||staleFilters()||!activeCount)return;
  batchBusy=true;selectionState();const expected=activeQuery,version=loadVersion,who=user?.id;
  try{
   const selection=await collectFeedbackSelection({count:activeCount,limit:activeLimit,fetchPage:async p=>{
    const q=new URLSearchParams(expected);q.set('page',String(p));return api('?'+q);
   },progress:(n,total)=>{$('notice').textContent=L('正在选取 ','Selecting ')+n+' / '+total}});
   if(loadVersion!==version||user?.id!==who||view!=='feedback'||activeQuery!==expected)return;
   batchSelection.clear();for(const [id,status] of selection)batchSelection.set(id,status);
   $('notice').textContent=L('已选中当前筛选下全部 '+selection.size+' 条反馈。','Selected all '+selection.size+' matching feedback items.');
  }catch(e){batchSelection.clear();$('notice').textContent=e.message==='selection-range'?L('结果数量超出分页范围，请缩小筛选。','Too many results. Narrow your filters.'):L('全选失败或列表已变更，请刷新后重试。','Selection failed or results changed. Refresh and retry.')}
  finally{batchBusy=false;selectionState()}
 });
 $('v31Batch').onclick=()=>run(async()=>{
  if(batchBusy||listBusy||staleFilters()||!batchSelection.size)return;
  const state=$('v31BatchState').value,target=labels[state],snapshot=new Map(batchSelection);
  if(!confirm(L('确认将所选 '+snapshot.size+' 条反馈更新为“'+target+'”？超过 20 条时分批提交，遇到失败将停止。','Set all '+snapshot.size+' selected items to '+state+'? More than 20 items are submitted in batches; processing stops on failure.')))return;
  batchBusy=true;selectionState();let result;
  try{
   result=await applyStatusBatches({selection:snapshot,status:state,post:data=>v31('',data),progress:(n,total)=>{$('notice').textContent=L('正在更新 ','Updating ')+n+' / '+total}});
  }finally{
   batchSelection.clear();batchBusy=false;
   if(user&&view==='feedback'){page=1;try{await load()}catch{resetSelection()}}else selectionState();
  }
  if(!result)return;
  $('notice').textContent=result.failed?L('已确认更新 '+result.done+' / '+result.total+' 条。'+(result.uncertain?'当前批次结果不确定，请先检查列表，不要立即重试。':'当前批次未更新，后续批次未发送。'), 'Confirmed '+result.done+' / '+result.total+' updates. '+(result.uncertain?'The last batch outcome is uncertain; inspect the list before retrying.':'The failed batch was not updated; later batches were not sent.')):L('批量更新成功：'+result.done+' 条','Batch update complete: '+result.done);
 });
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
function showLogin(){ops.stop();clearAccount();renderOverview(null);for(const k of ['total','pending','processing','completed'])$(k).textContent='—';user=null;loadVersion++;listBusy=false;resetSelection();$('login').hidden=false;$('dashboard').hidden=true;if($('detail').open)$('detail').close();$('list').replaceChildren();$('teachers').replaceChildren();$('detailContent').replaceChildren();$('password').textContent='';$('credential').hidden=true;}
function showDashboard(){ $('login').hidden=true;$('dashboard').hidden=false;$('name').textContent=user.display_name;$('role').textContent=user.role==='admin'?'管理员':'教师';$('initial').textContent=user.display_name[0]||'教';$('teacherNav').hidden=user.role!=='admin';$('monitorNav').hidden=user.role!=='admin';$('v311RecipientFilter').hidden=user.role!=='admin';$('v311RecipientFilter').value='';view='feedback';switchView('feedback');}
async function run(fn,target='notice'){try{$(target).textContent='';await fn()}catch(e){$(target).textContent=e.message}}
$('loginForm').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,b=form.querySelector('button');b.disabled=true;await run(async()=>{user=(await api('',{action:'login',...Object.fromEntries(new FormData(form))})).user;form.reset();showDashboard()},'loginMessage');b.disabled=false};
$('logout').onclick=()=>run(async()=>{await api('',{action:'logout'});showLogin()});
$('refresh').onclick=()=>run(()=>view==='feedback'?load():view==='teachers'?loadTeachers():$('opsRefresh').click());
$('feedbackNav').onclick=()=>switchView('feedback');$('teacherNav').onclick=()=>switchView('teachers');$('monitorNav').onclick=()=>switchView('monitor');
function switchView(v){if(batchBusy||!user||(v!=='feedback'&&user.role!=='admin'))return;if(v!==view)resetSelection();if(v!=='monitor')ops.stop();view=v;$('feedbackView').hidden=v!=='feedback';$('teacherView').hidden=v!=='teachers';$('monitorView').hidden=v!=='monitor';$('feedbackNav').classList.toggle('selected',v==='feedback');$('teacherNav').classList.toggle('selected',v==='teachers');$('monitorNav').classList.toggle('selected',v==='monitor');$('heading').textContent=v==='feedback'?L('反馈管理','Feedback'):v==='teachers'?L('账号与权限','Accounts and permissions'):L('运营监控','Operations monitor');if(v==='monitor')ops.start();else run(()=>v==='feedback'?load():loadTeachers())}
$('filter').onsubmit=e=>{e.preventDefault();if(batchBusy)return;page=1;run(load)};
$('filter').addEventListener('input',()=>{if(!batchBusy){if(staleFilters())batchSelection.clear();selectionState()}});
$('filter').addEventListener('change',()=>{if(!batchBusy){if(staleFilters())batchSelection.clear();selectionState()}});
$('prev').onclick=()=>{if(batchBusy||listBusy)return;page=Math.max(1,page-1);run(()=>load(true))};
$('next').onclick=()=>{if(batchBusy||listBusy)return;page++;run(()=>load(true))};
function cell(row,text){const td=el('td',text);row.append(td);return td}
function empty(tbody,span,text){const row=el('tr'),td=cell(row,text);td.colSpan=span;td.className='empty';tbody.append(row)}
async function load(preserve=false){
 if(batchBusy||!user)return;
 const version=++loadVersion,query=filterQuery();
 if(!preserve||query!==activeQuery)resetSelection();
 listBusy=true;selectionState();
 const q=new URLSearchParams(query);q.set('page',String(page));
 let d;
 try{d=await api('?'+q)}catch(e){if(version===loadVersion){listBusy=false;resetSelection()}throw e}
 if(version!==loadVersion)return;
 listBusy=false;
 if(!user||view!=='feedback'){selectionState();return}
 // A changing list invalidates a cross-page selection before status updates.
 if(preserve&&activeCount!==d.count)batchSelection.clear();
 activeQuery=query;activeCount=d.count;activeLimit=d.limit;page=d.page;
 for(const k of ['total','pending','processing','completed'])$(k).textContent=d.stats[k];
 renderOverview(d.stats);
 const tbody=$('list');tbody.replaceChildren();pageItems=d.feedback;
 if(!d.feedback.length)empty(tbody,5,'没有符合条件的反馈');
 for(const f of d.feedback){const row=el('tr'),first=cell(row);const check=el('input');check.type='checkbox';check.className='v31-select';check.value=f.id;check.setAttribute('aria-label',L('选择反馈 ','Select feedback ')+f.id);check.onchange=()=>{if(batchBusy||listBusy||staleFilters()){selectionState();return}if(check.checked)batchSelection.set(f.id,f.status);else batchSelection.delete(f.id);selectionState()};first.append(check);first.append(el('strong',f.subject||(window.EchoLanguage?.category(f.category)??f.category)),el('p',f.message,'snippet'));cell(row,f.recipient_is_admin?L('管理员专属','Administrator only'):f.teacher_name||(window.EchoLanguage?.t('未分配')??'未分配'));cell(row).append(el('span',labels[f.status]||f.status,'tag '+f.status));cell(row,fmt(f.created_at));cell(row).append(button('详情',()=>run(()=>detail(f.id))));tbody.append(row)}
 selectionState();$('pageInfo').textContent='共 '+d.count+' 条 · 第 '+d.page+' 页';
}
async function loadTeachers(){
 const d=await api('?view=teachers');teachers=d.teachers;
 if(view!=='teachers'||!user)return;
 const tbody=$('teachers');tbody.replaceChildren();
 for(const t of teachers){const row=el('tr');cell(row,t.display_name);cell(row,t.username);cell(row,t.role==='admin'?'管理员':'教师');cell(row,t.active?'启用':'已停用');const actions=cell(row);actions.className='row-actions';actions.append(button(L('管理账号','Manage account'),()=>openAccount(t)));tbody.append(row)}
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
 if(batchBusy)return;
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
const ops=operations({L,active:()=>view==='monitor'&&user?.role==='admin',onUnauthorized:()=>showLogin()});
let accountTarget=null,accountBusy=false,accountRelogin=false;
function clearAccount(){
 accountTarget=null;accountRelogin=false;
 $('accountForm').reset();$('accountGenerated').textContent='';$('accountResult').hidden=true;$('accountForm').hidden=false;$('accountMessage').textContent='';
 if($('accountDialog').open)$('accountDialog').close();
}
function accountFields(){
 const action=$('accountAction').value,generate=$('accountGenerate').checked;
 $('accountPasswordFields').hidden=action!=='password';$('accountNewPassword').required=action==='password'&&!generate;$('accountNewPassword').disabled=action!=='password'||generate;
 $('accountRoleField').hidden=action!=='role';$('accountActiveField').hidden=action!=='active';
}
function openAccount(t){if(user?.role!=='admin'||accountBusy)return;clearAccount();accountTarget=t;$('accountTarget').textContent=t.display_name+' · '+t.username;$('accountRole').value=t.role;$('accountActive').value=String(t.active);accountFields();$('accountDialog').showModal()}
function finishAccount(){if(accountBusy)return;const relogin=accountRelogin;clearAccount();if(relogin)showLogin();else if(user?.role==='admin'&&view==='teachers')run(loadTeachers)}
$('accountAction').onchange=accountFields;$('accountGenerate').onchange=accountFields;$('accountCancel').onclick=finishAccount;$('accountDone').onclick=finishAccount;
$('accountDialog').oncancel=e=>{e.preventDefault();finishAccount()};
$('accountForm').onsubmit=async e=>{
 e.preventDefault();if(accountBusy||!accountTarget||user?.role!=='admin')return;
 const a=$('accountAction').value,data={id:accountTarget.id,action:a,confirm_password:$('accountConfirm').value};
 if(a==='password'){data.generate=$('accountGenerate').checked;if(!data.generate)data.password=$('accountNewPassword').value}
 else if(a==='role')data.role=$('accountRole').value;else data.active=$('accountActive').value==='1';
 accountBusy=true;const b=$('accountForm').querySelector('button[type=submit]');b.disabled=true;$('accountCancel').disabled=true;
 try{
  const r=await fetch('/api/accounts',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const d=await r.json();
  if(r.status===401){showLogin();return}if(!r.ok)throw Error(d.error||'Request failed');
  accountRelogin=!!d.self_relogin;$('accountForm').hidden=true;$('accountResultHint').textContent=d.password?L('请立即复制自动生成的新密码，关闭后无法再次查看。','Copy the generated password now; it cannot be viewed again.'):L('账号已更新，旧会话已失效。','Account updated; previous sessions revoked.');$('accountGenerated').textContent=d.password||'';$('accountResult').hidden=false;
  if(accountRelogin){ops.stop();$('dashboard').hidden=true;$('login').hidden=false;user=null;}
 }catch(err){$('accountMessage').textContent=err.message}finally{accountBusy=false;b.disabled=false;$('accountCancel').disabled=false;$('accountConfirm').value='';$('accountNewPassword').value='';data.confirm_password='';delete data.password}
};
(async()=>{try{user=(await api('?view=me')).user;showDashboard()}catch{showLogin()}})();
