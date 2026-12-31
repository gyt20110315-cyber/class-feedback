import {random,digest,json,fail,sameOrigin,readBody,validId} from '../lib/security.js';

const action='student_feedback';
const configured=env=>typeof env.TURNSTILE_SITE_KEY==='string'&&env.TURNSTILE_SITE_KEY.trim()&&typeof env.TURNSTILE_SECRET_KEY==='string'&&env.TURNSTILE_SECRET_KEY.trim()&&!/^[123]x0{5}/.test(env.TURNSTILE_SITE_KEY)&&!/^([123])x0{5}/.test(env.TURNSTILE_SECRET_KEY);
export async function onRequestGet({env}){
  if(!configured(env))return fail('人机验证尚未配置，请稍后再试。',503);
  if(!env.DB)return fail('数据库不可用',503);
  try{
    const {results}=await env.DB.prepare("SELECT id,display_name,role FROM teachers WHERE active=1 AND role IN ('teacher','admin') ORDER BY display_name,id").all();
    return json({sitekey:env.TURNSTILE_SITE_KEY,recipients:{teachers:results.filter(t=>t.role==='teacher').map(t=>({id:t.id,name:t.display_name})),admin:results.some(t=>t.role==='admin')}});
  }catch{return fail('收件人列表暂不可用，请刷新页面。',503)}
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
  const recipient=data.recipient;
  const recipientId=typeof recipient==='string'&&/^[1-9][0-9]{0,15}$/.test(recipient)?Number(recipient):null;
  if(recipient!=='admin'&&!validId(recipientId))return fail('请选择反馈收件人。');
  const token=data.turnstile_token;
  if(typeof token!=='string'||!token||token.length>2048)return fail('请先完成人机验证。',403);
  try{
    const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token}),
      signal:AbortSignal.timeout(8000)
    });
    if(!verify.ok)return fail('验证服务暂不可用，请稍后重试。',503);
    const result=await verify.json();
    if(!result.success||result.hostname!==new URL(request.url).hostname||result.action!==action)
      return fail('人机验证未通过或已过期，请重新验证。',403);
    const tracking_token=random();
    // The active recipient is validated in the same write; student input cannot assign an admin by ID.
    const destination=recipient==='admin'?"role='admin' AND active=1":"role='teacher' AND active=1 AND id=?";
    const inserted=await env.DB.prepare("INSERT INTO feedback (category,subject,message,tracking_hash,teacher_id) SELECT ?,?,?,?,id FROM teachers WHERE "+destination+" ORDER BY id LIMIT 1").bind(data.category,subject,message,await digest(tracking_token),...(recipient==='admin'?[]:[recipientId])).run();
    if(!inserted.meta.changes)return fail('收件人已停用或不存在，请刷新后重新选择。',409);
    return json({ok:true,tracking_token},201);
  }catch{return fail('暂时无法提交，请稍后重试。',503)}
}
