import {readBody,digest,json,fail} from '../lib/security.js';
export async function onRequestPost({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 let d;try{d=await readBody(request)}catch{return fail('无效请求')}
 if(typeof d.token!=='string'||! /^[a-f0-9]{64}$/.test(d.token))return fail('凭证格式错误');
 try{
 const f=await env.DB.prepare('SELECT id,category,subject,status,created_at FROM feedback WHERE tracking_hash=?').bind(await digest(d.token)).first();
 if(!f)return fail('查询凭证无效',404);
 const {results}=await env.DB.prepare('SELECT body,created_at FROM feedback_replies WHERE feedback_id=? ORDER BY id').bind(f.id).all();
 const events=await env.DB.prepare('SELECT new_status AS status,created_at FROM feedback_status_events WHERE feedback_id=? ORDER BY id').bind(f.id).all();
 return json({events:events.results,feedback:{category:f.category,subject:f.subject,status:f.status,created_at:f.created_at},replies:results});
 }catch{return fail('查询失败',500)}
}
