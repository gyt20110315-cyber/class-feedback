const form=document.querySelector('#feedback');
const message=form.elements.message;
const status=document.querySelector('#status');
const submit=form.querySelector('button[type=submit]');
const receipt=document.querySelector('#receipt');
const code=document.querySelector('#receiptCode');
const notice=document.querySelector('#verificationStatus');
let widget=null,token='',sending=false;
const L=(zh,en)=>window.EchoLanguage?.L(zh,en)??zh;
const preview=document.querySelector('#v31Preview'),confirmSend=document.querySelector('#v31Confirm'),draft=document.querySelector('#v31Draft');
let snapshot=null,receiptSaved=false,ambiguous=false,draftTimer=null;
const draftKey='echo:v31:draft',maxAge=30*60*1000;
const fields=()=>({category:form.elements.category.value,subject:form.elements.subject.value,message:message.value});
const hasDraft=()=>Boolean(fields().category||fields().subject.trim()||fields().message.trim());
const draftNotice=document.querySelector('#v31DraftNotice');
function removeDraft(){if(draftTimer!==null){clearTimeout(draftTimer);draftTimer=null}try{sessionStorage.removeItem(draftKey)}catch{}}
function expireDraft(age=0){if(draftTimer!==null)clearTimeout(draftTimer);draftTimer=setTimeout(()=>{removeDraft();if(draft){draft.checked=false;draftNotice.textContent=L('临时草稿已过期；当前编辑内容仍保留在页面。','Temporary draft expired; current text remains on the page.')}},Math.max(0,maxAge-age))}
function saveDraft(){if(!draft?.checked||!hasDraft()){removeDraft();return}try{sessionStorage.setItem(draftKey,JSON.stringify({at:Date.now(),...fields()}));expireDraft();draftNotice.textContent=L('草稿仅保留 30 分钟，请勿在共用设备开启。','Draft stays for 30 minutes; avoid on shared devices.')}catch{draftNotice.textContent=L('浏览器无法暂存草稿。','Draft storage unavailable.')}}
function guidance(){const tips={'课堂问题':['说明哪个知识点没听懂，最好举一个例子。','Name the learning point and give an example.'],'作业与考试':['写明题目、要求或遇到的困难，不必填写姓名。','Describe the task or difficulty, without your name.'],'学习建议':['描述希望如何调整课堂或学习方式。','Describe the change you would like to see.'],'其他':['简洁说明情况和希望得到的帮助。','Describe the situation and the help you need.']};const tip=tips[fields().category];document.querySelector('#v31Hint').textContent=tip?L(...tip):''}
if(draft){
 try{const d=JSON.parse(sessionStorage.getItem(draftKey)||'null');if(d&&Date.now()-d.at<maxAge&&typeof d.message==='string'&&typeof d.subject==='string'){form.elements.category.value=d.category;form.elements.subject.value=d.subject.slice(0,80);message.value=d.message.slice(0,2000);draft.checked=true;expireDraft(Date.now()-d.at);draftNotice.textContent=L('已恢复临时草稿。','Temporary draft restored.');document.querySelector('#count').textContent=message.value.length+' / 2000';guidance()}else removeDraft()}catch{removeDraft()}
 draft.addEventListener('change',saveDraft);
 form.addEventListener('input',()=>{guidance();saveDraft()});
 document.querySelector('#v31Clear').onclick=()=>{if(!hasDraft()||window.confirm(L('清除未提交的内容？','Clear unsent content?'))){form.reset();removeDraft();guidance();document.querySelector('#count').textContent='0 / 2000';draftNotice.textContent='';}};
 window.addEventListener('beforeunload',e=>{if(hasDraft()||(!receipt.hidden&&!receiptSaved)||sending){e.preventDefault();e.returnValue=''}});
 document.querySelector('#v31SaveReceipt').onclick=()=>{if(!code.value)return;const u=URL.createObjectURL(new Blob(['Classroom Echo\n'+location.origin+'/receipt\n'+code.value+'\nKeep private.'],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download='classroom-echo-receipt.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);receiptSaved=true;};
}

const sync=()=>{submit.disabled=sending||!token;if(confirmSend)confirmSend.disabled=sending||!token};
message.addEventListener('input',()=>{document.querySelector('#count').textContent=message.value.length+' / 2000'});
function clearVerification(text){
  token='';notice.textContent=text;sync();
}
async function initVerification(){
  clearVerification('正在加载人机验证…');
  try{
    const response=await fetch('/api/feedback',{cache:'no-store'});
    const config=await response.json();
    if(!response.ok||!config.sitekey)throw Error(config.error||'验证服务暂不可用');
    if(!window.turnstile){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.onload=resolve;script.onerror=reject;document.head.append(script);
      });
    }
    widget=window.turnstile.render('#verification',{language:window.EchoLanguage?.widgetLanguage||'auto',
      sitekey:config.sitekey,action:'student_feedback',appearance:'interaction-only',size:'flexible',
      'response-field':false,
      callback:value=>{token=value;notice.textContent='验证通过';sync()},
      'expired-callback':()=>{clearVerification('验证已过期，正在重新验证。');if(widget!==null)window.turnstile.reset(widget)},
      'error-callback':()=>{clearVerification('验证失败，请刷新页面重试。')}
    });
  }catch{clearVerification('无法加载人机验证，请检查网络并刷新页面。')}
}
form.addEventListener('submit',event=>{
 event.preventDefault();if(!token||sending||!form.reportValidity())return;
 if(ambiguous&&!window.confirm(L('上次提交结果不确定，继续可能重复发送。确认继续？','The previous result is uncertain. Sending again may duplicate it. Continue?')))return;
 if(!receipt.hidden&&!receiptSaved&&!window.confirm(L('请先保留上一条反馈的凭证。继续？','Save the previous receipt first. Continue?')))return;
 snapshot=fields();document.querySelector('#v31PreviewMeta').textContent=[window.EchoLanguage?.category(snapshot.category)??snapshot.category,snapshot.subject].filter(Boolean).join(' · ');document.querySelector('#v31PreviewText').textContent=snapshot.message;preview.showModal();
});
document.querySelector('#v31Edit').onclick=()=>preview.close();
confirmSend.onclick=async()=>{
  if(!token||sending||!snapshot)return;
  preview.close();
  sending=true;form.inert=true;sync();status.textContent='正在发送…';
  try{
    const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...snapshot,turnstile_token:token})});
    const data=await response.json();
    if(!response.ok){if(response.status>=500)ambiguous=true;throw Error(data.error||'提交失败，请稍后重试。');}
    if(!/^[a-f0-9]{64}$/.test(data.tracking_token||'')){ambiguous=true;throw Error('反馈可能已提交，但未收到查询凭证。请勿立即重复发送。')}
    form.reset();removeDraft();guidance();draftNotice.textContent='';ambiguous=false;receiptSaved=false;
    code.value=data.tracking_token;receipt.hidden=false;
    document.querySelector('#count').textContent='0 / 2000';
    status.textContent='反馈已发送，谢谢你认真表达。';
  }catch(error){if(error instanceof TypeError||error instanceof SyntaxError)ambiguous=true;status.textContent=ambiguous?L('提交结果不确定，请勿立即重复发送。','Submission status uncertain. Do not immediately resend.'):error.message||'提交失败。'}
  finally{sending=false;form.inert=false;clearVerification('正在重新验证…');if(widget!==null)window.turnstile.reset(widget);sync()}
};
document.querySelector('#copyReceipt').addEventListener('click',async()=>{
  if(!code.value)return;
  try{await navigator.clipboard.writeText(code.value);receiptSaved=true;status.textContent='查询凭证已复制，请安全保存。'}
  catch{code.select();status.textContent='请手动复制查询凭证。'}
});
initVerification();
