const form=document.querySelector('#feedback');
const message=form.elements.message;
const status=document.querySelector('#status');
const submit=form.querySelector('button[type=submit]');
const receipt=document.querySelector('#receipt');
const code=document.querySelector('#receiptCode');
const notice=document.querySelector('#verificationStatus');
let widget=null,token='',sending=false;
const sync=()=>{submit.disabled=sending||!token};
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
    await new Promise(resolve=>window.turnstile.ready(resolve));
    widget=window.turnstile.render('#verification',{
      sitekey:config.sitekey,action:'student_feedback',appearance:'interaction-only',size:'flexible',
      'response-field':false,
      callback:value=>{token=value;notice.textContent='验证通过';sync()},
      'expired-callback':()=>{clearVerification('验证已过期，正在重新验证。');if(widget!==null)window.turnstile.reset(widget)},
      'error-callback':()=>{clearVerification('验证失败，请刷新页面重试。')}
    });
  }catch{clearVerification('无法加载人机验证，请检查网络并刷新页面。')}
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!token||sending)return;
  sending=true;sync();status.textContent='正在发送…';
  try{
    const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),turnstile_token:token})});
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'提交失败，请稍后重试。');
    if(!/^[a-f0-9]{64}$/.test(data.tracking_token||''))throw Error('反馈可能已提交，但未收到查询凭证。请勿立即重复发送。');
    form.reset();
    code.value=data.tracking_token;receipt.hidden=false;
    document.querySelector('#count').textContent='0 / 2000';
    status.textContent='反馈已发送，谢谢你认真表达。';
  }catch(error){status.textContent=error.message||'网络连接失败，请稍后重试。'}
  finally{sending=false;clearVerification('正在重新验证…');if(widget!==null)window.turnstile.reset(widget);sync()}
});
document.querySelector('#copyReceipt').addEventListener('click',async()=>{
  if(!code.value)return;
  try{await navigator.clipboard.writeText(code.value);status.textContent='查询凭证已复制，请安全保存。'}
  catch{code.select();status.textContent='请手动复制查询凭证。'}
});
initVerification();
