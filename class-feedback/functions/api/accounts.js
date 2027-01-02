import {actor,sessionToken,digest,passwordHash,equal,random,readBody,sameOrigin,json,fail,validId,cookie} from '../lib/security.js';
export async function onRequestPost({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 if(!sameOrigin(request))return fail('请求来源无效',403);
 let d;try{d=await readBody(request)}catch{return fail('无效请求')}
 const db=env.DB;
 try{
 const u=await actor(request,db);if(!u)return fail('请先登录',401);if(u.role!=='admin')return fail('没有权限',403);
 if(!validId(d.id)||!['password','role','active'].includes(d.action))return fail('无效操作');
 if(typeof d.confirm_password!=='string'||d.confirm_password.length<16||d.confirm_password.length>128)return fail('请输入当前管理员密码',403);
 const now=Math.floor(Date.now()/1000);
 // Limit unsuccessful re-authentication, separately from normal login attempts.
 const limit=await db.prepare('INSERT INTO login_attempts(key,window_start,attempts) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window_start<=? THEN 1 ELSE attempts+1 END,window_start=CASE WHEN window_start<=? THEN excluded.window_start ELSE window_start END RETURNING attempts').bind('account-confirm:'+u.id,now,now-300,now-300).first();
 if(limit.attempts>8)return fail('确认次数过多，请 5 分钟后重试',429);
 const me=await db.prepare("SELECT password_salt,password_hash FROM teachers WHERE id=? AND role='admin' AND active=1").bind(u.id).first();
 if(!me||!equal(await passwordHash(d.confirm_password,me.password_salt),me.password_hash))return fail('管理员密码错误',403);
 // Recheck session, current role and credential in the actual UPDATE, not just before await.
 const auth="EXISTS(SELECT 1 FROM teachers a JOIN sessions s ON s.teacher_id=a.id WHERE a.id=? AND a.active=1 AND a.role='admin' AND a.password_hash=? AND a.password_salt=? AND s.token_hash=? AND s.expires_at>?)";
 const guard=[u.id,me.password_hash,me.password_salt,await digest(sessionToken(request)),now];
 const target=await db.prepare('SELECT id,role,active FROM teachers WHERE id=?').bind(d.id).first();if(!target)return fail('账号不存在',404);
 let set,args,change,newPassword;
 if(d.action==='password'){
  newPassword=d.generate===true?random(20):d.password;
  if(typeof newPassword!=='string'||newPassword.length<16||newPassword.length>128)return fail('新密码长度须为 16–128 字符');
  const salt=random(16);set='password_hash=?,password_salt=?';args=[await passwordHash(newPassword,salt),salt];change='password';
 }else if(d.action==='role'){
  if(!['teacher','admin'].includes(d.role)||d.role===target.role)return fail('请选择不同角色');
  set='role=?';args=[d.role];change='role:'+target.role+'→'+d.role;
 }else{
  if(typeof d.active!=='boolean'||Number(d.active)===target.active)return fail('请选择不同状态');
  set='active=?';args=[Number(d.active)];change=d.active?'enable':'disable';
 }
 // D1 batch is atomic; the trigger rejects last-admin changes and revokes previous sessions.
 const result=await db.batch([
  db.prepare('UPDATE teachers SET '+set+' WHERE id=? AND role=? AND active=? AND '+auth).bind(...args,d.id,target.role,target.active,...guard),
  db.prepare('INSERT INTO echo_account_audit(actor_id,target_id,action,created_at) SELECT ?,?,?,? WHERE changes()>0').bind(u.id,d.id,change,now),
  db.prepare('DELETE FROM login_attempts WHERE key=?').bind('account-confirm:'+u.id)
 ]);
 if(!result[0]?.meta?.changes)return fail('账号状态已变化，请重新登录或刷新',409);
 const self=d.id===u.id;
 return json({ok:true,self_relogin:self,...(d.action==='password'&&d.generate===true?{password:newPassword}:{})},200,self?{'Set-Cookie':cookie('',0)}:{});
 }catch(e){if(String(e?.message||'').includes('last_active_admin'))return fail('不能停用或降级最后一个启用的管理员',409);return fail('操作失败，请检查数据库迁移',500)}
}
