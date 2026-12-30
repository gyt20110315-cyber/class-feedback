import {random,digest,json,fail,sameOrigin,readBody} from '../lib/security.js';

const action='student_feedback';
const configured=env=>typeof env.TURNSTILE_SITE_KEY==='string'&&env.TURNSTILE_SITE_KEY.trim()&&typeof env.TURNSTILE_SECRET_KEY==='string'&&env.TURNSTILE_SECRET_KEY.trim()&&!/^[123]x0{5}/.test(env.TURNSTILE_SITE_KEY)&&!/^([123])x0{5}/.test(env.TURNSTILE_SECRET_KEY);
export function onRequestGet({env}){
  if(!configured(env))return fail('人机验证尚未配置，请稍后再试。',503);
  return json({sitekey:env.TURNSTILE_SITE_KEY});
}
export async function onRequestPost({request,env}){
  if(!env.DB||!configured(env))return fail('服务暂不可用，请稍后再试。',503);
  if(!sameOrigin(request))return fail('请求来源无效。',403);
  let data;
  try{data=await readBody(request)}catch{return fail('提交格式不正确。',400)}
  const allowed=['课堂问题','作业与考试','学习建议','其他'];
  if(!allowed.includes(data.category)||typeof data.message!=='string'||typeof data.subject!=='string')return fail('请正确填写反馈。');
  const message=data.message.trim(),subject=data.subject.trim();
  if(message.length<2||message.length>2000||subject.length>80)return fail('请检查反馈内容长度。');
  const token=data.turnstile_token;
  if(typeof token!=='string'||!token||token.length>2048)return fail('请先完成人机验证。',403);
  try{
    const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token}),
      signal:AbortSignal.timeout(8000)
    });
    if(!verify.ok){let codes=[];try{const v=await verify.json();codes=Array.isArray(v['error-codes'])?v['error-codes'].filter(c=>['missing-input-secret','invalid-input-secret','missing-input-response','invalid-input-response','bad-request','timeout-or-duplicate','internal-error'].includes(c)):[]}catch{}return fail('验证服务暂不可用 (HTTP '+verify.status+'; '+(codes.join(',')||'unknown')+')，请稍后重试。',503);}
    const result=await verify.json();
    if(!result.success||result.hostname!==new URL(request.url).hostname||result.action!==action)
      return fail('人机验证未通过或已过期，请重新验证。',403);
    const tracking_token=random();
    await env.DB.prepare('INSERT INTO feedback (category, subject, message, tracking_hash) VALUES (?, ?, ?, ?)').bind(data.category,subject,message,await digest(tracking_token)).run();
    return json({ok:true,tracking_token},201);
  }catch{return fail('暂时无法提交，请稍后重试。',503)}
}
