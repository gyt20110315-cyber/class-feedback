const form=document.querySelector('#receiptForm'),status=document.querySelector('#receiptStatus'),result=document.querySelector('#result');const labels={pending:'待处理',processing:'处理中',completed:'已完成'};
const L=(zh,en)=>window.EchoLanguage?.L(zh,en)??zh;
const displayStatus=s=>({pending:L('待处理','Pending'),processing:L('处理中','Processing'),completed:L('已完成','Completed')})[s]||s;
function timeline(d){
 add('h2',L('处理时间线','Status timeline'));const list=add('ol','');list.className='v31-timeline';
 const rows=[{created_at:d.feedback.created_at,label:L('已提交','Submitted')},...(d.events||[]).map(e=>({created_at:e.created_at,label:displayStatus(e.status)})),...d.replies.map(r=>({created_at:r.created_at,label:L('教师已回复','Teacher replied')}))].sort((a,b)=>a.created_at.localeCompare(b.created_at));
 for(const e of rows){const li=add('li',e.label,list);add('small',window.EchoLanguage?.date(e.created_at)+' (UTC+8)',li)}
 if(!(d.events||[]).length&&d.feedback.status!=='pending')add('p',L('历史状态更新时间未记录。','Historical status change time was not recorded.'));
}
function add(tag,text,parent=result){const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
form.onsubmit=async e=>{e.preventDefault();result.replaceChildren();const b=form.querySelector('button');b.disabled=true;status.textContent='正在查询…';try{const token=form.elements.token.value.trim();const res=await fetch('/api/receipt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token}),cache:'no-store'});const d=await res.json();if(!res.ok)throw Error(d.error||'查询失败');status.textContent='当前状态：'+(labels[d.feedback.status]||d.feedback.status);if(d.feedback.subject)add('h2',d.feedback.subject);timeline(d);add('h2',L('教师回复','Teacher replies'));if(!d.replies.length)add('p','暂时没有教师回复。');for(const r of d.replies){const entry=add('div','');entry.className='entry';add('small',(window.EchoLanguage?window.EchoLanguage.date(r.created_at)+' (UTC+8)':r.created_at+' UTC'),entry);add('p',r.body,entry)}}catch(e){status.textContent=e.message}finally{b.disabled=false}};
