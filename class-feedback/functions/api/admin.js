import {random,digest,passwordHash,equal,json,fail,readBody,sameOrigin,cookie,sessionToken,actor,validId} from '../lib/security.js';
const statuses=['pending','processing','completed'];
const safeUsers='id,username,display_name,role,active';
const scope=user=>user.role==='admin'?['1=1',[]]:['f.teacher_id=?',[user.id]];
async function rate(db,key,now,max){
 const row=await db.prepare('INSERT INTO login_attempts(key,window_start,attempts) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN window_start<=? THEN 1 ELSE attempts+1 END,window_start=CASE WHEN window_start<=? THEN excluded.window_start ELSE window_start END RETURNING attempts').bind(key,now,now-300,now-300).first();
 return row.attempts<=max;
}
async function login(request,db,data){
 const username=typeof data.username==='string'?data.username.trim().toLowerCase():'';
 const password=data.password;
 if(!/^[a-z0-9_.-]{3,40}$/.test(username)||typeof password!=='string'||password.length>128||password.length<16)return fail('账号或密码错误',401);
 const now=Math.floor(Date.now()/1000);
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 if(!await rate(db,'ip:'+await digest(ip),now,30)||!await rate(db,'user:'+await digest(username),now,8))return fail('尝试次数过多，5 分钟后再试',429);
 const u=await db.prepare('SELECT * FROM teachers WHERE username=?').bind(username).first();
 const expected=await passwordHash(password,u?.password_salt||'00000000000000000000000000000000');
 if(!u||!u.active||!equal(expected,u.password_hash))return fail('账号或密码错误',401);
 const token=random(), hash=await digest(token);
 await db.batch([
 db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(now),
 db.prepare('DELETE FROM login_attempts WHERE window_start<?').bind(now-86400),
 db.prepare('INSERT INTO sessions(token_hash,teacher_id,expires_at) VALUES(?,?,?)').bind(hash,u.id,now+28800)]);
 return json({user:{id:u.id,username:u.username,display_name:u.display_name,role:u.role}},200,{'Set-Cookie':cookie(token,28800)});
}
export async function onRequestGet({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 try {
 const db=env.DB,u=await actor(request,db); if(!u)return fail('请先登录',401);
 const url=new URL(request.url),view=url.searchParams.get('view')||'list';
 const [cond,params]=scope(u);
 if(view==='me')return json({user:u});
 if(view==='teachers'){
 if(u.role!=='admin')return fail('没有权限',403);
 const {results}=await db.prepare('SELECT '+safeUsers+' FROM teachers ORDER BY display_name').all();return json({teachers:results});
 }
 if(view==='detail'){
 const id=Number(url.searchParams.get('id'));if(!validId(id))return fail('无效编号');
 const f=await db.prepare('SELECT f.id,f.category,f.subject,f.message,f.created_at,f.status,f.teacher_id,f.tracking_hash IS NOT NULL AS can_reply,t.display_name AS teacher_name,COALESCE(t.role=\'admin\',0) AS recipient_is_admin FROM feedback f LEFT JOIN teachers t ON t.id=f.teacher_id WHERE f.id=? AND '+cond).bind(id,...params).first();
 if(!f)return fail('反馈不存在或无权限',404);
 const [notes,replies]=await db.batch([
 db.prepare('SELECT n.id,n.body,n.created_at,t.display_name FROM feedback_notes n JOIN teachers t ON t.id=n.author_id JOIN feedback f ON f.id=n.feedback_id WHERE f.id=? AND '+cond+' ORDER BY n.id').bind(id,...params),
 db.prepare('SELECT n.id,n.body,n.created_at,t.display_name FROM feedback_replies n JOIN teachers t ON t.id=n.author_id JOIN feedback f ON f.id=n.feedback_id WHERE f.id=? AND '+cond+' ORDER BY n.id').bind(id,...params)]);
 return json({feedback:f,notes:notes.results,replies:replies.results});
 }
 if(view!=='list')return fail('未知视图');
 const status=url.searchParams.get('status')||'',q=(url.searchParams.get('q')||'').slice(0,100),page=Math.max(1,Math.min(10000,Math.floor(Number(url.searchParams.get('page')))||1)),limit=30;
 let where=cond,args=[...params];
 if(status){if(!statuses.includes(status))return fail('无效状态');where+=' AND f.status=?';args.push(status);}
 const category=url.searchParams.get('category')||'',days=Number(url.searchParams.get('days')||0),priority=url.searchParams.get('priority')==='1',subject=(url.searchParams.get('subject')||'').slice(0,80);
 if(category){if(!['课堂问题','作业与考试','学习建议','其他'].includes(category))return fail('无效类型');where+=' AND f.category=?';args.push(category);}
 if(![0,7,30,90].includes(days))return fail('无效日期范围');
 if(days){where+=' AND f.created_at>=datetime(\'now\',?)';args.push('-'+days+' days');}
 if(subject){where+=' AND instr(f.subject,?)>0';args.push(subject);}
 const recipient=url.searchParams.get('recipient')||'';
 if(recipient){
  if(u.role!=='admin'||!['admin','teacher','unassigned'].includes(recipient))return fail('无效收件人筛选');
  if(recipient==='unassigned')where+=' AND f.teacher_id IS NULL';
  else{where+=' AND EXISTS (SELECT 1 FROM teachers rt WHERE rt.id=f.teacher_id AND rt.role=?)';args.push(recipient)}
 }
 if(priority)where+=" AND f.status IN ('pending','processing')";
 if(q){where+=' AND (instr(f.message,?)>0 OR instr(f.subject,?)>0 OR instr(f.category,?)>0)';args.push(q,q,q);}
 const [stats,list,count]=await db.batch([
 db.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(f.status='pending'),0) AS pending,COALESCE(SUM(f.status='processing'),0) AS processing,COALESCE(SUM(f.status='completed'),0) AS completed,COALESCE(SUM(date(f.created_at,'+8 hours')=date('now','+8 hours')),0) AS today FROM feedback f WHERE "+cond).bind(...params),
 db.prepare('SELECT f.id,f.category,f.subject,substr(f.message,1,160) AS message,f.created_at,f.status,f.teacher_id,t.display_name AS teacher_name,COALESCE(t.role=\'admin\',0) AS recipient_is_admin FROM feedback f LEFT JOIN teachers t ON t.id=f.teacher_id WHERE '+where+(priority?" ORDER BY CASE f.status WHEN 'pending' THEN 0 ELSE 1 END,f.created_at ASC,f.id ASC LIMIT ? OFFSET ?":' ORDER BY f.id DESC LIMIT ? OFFSET ?')).bind(...args,limit,(page-1)*limit),
 db.prepare('SELECT COUNT(*) AS count FROM feedback f WHERE '+where).bind(...args)]);
 return json({user:u,stats:stats.results[0],feedback:list.results,count:count.results[0].count,page,limit});
 }catch{return fail('读取失败，请检查数据库迁移',500);}
}
export async function onRequestPost({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 if(!sameOrigin(request))return fail('请求来源无效',403);
 let d;try{d=await readBody(request)}catch{return fail('无效请求')}
 const db=env.DB;
 try{
 if(d.action==='login')return await login(request,db,d);
 const u=await actor(request,db); if(!u)return fail('请先登录',401);
 if(d.action==='logout'){
 const token=sessionToken(request);await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(token)).run();
 return json({ok:true},200,{'Set-Cookie':cookie('',0)});
 }
 if(['create_teacher','reset_password','set_active','assign'].includes(d.action)&&u.role!=='admin')return fail('没有权限',403);
 if(d.action==='create_teacher'){
 const username=typeof d.username==='string'?d.username.trim().toLowerCase():'',name=typeof d.display_name==='string'?d.display_name.trim():'';
 if(!/^[a-z0-9_.-]{3,40}$/.test(username)||!name||name.length>80)return fail('账号或姓名格式错误');
 if(await db.prepare('SELECT id FROM teachers WHERE username=?').bind(username).first())return fail('账号已存在',409);
 const password=random(20),salt=random(16);
 await db.prepare("INSERT INTO teachers(username,display_name,role,password_salt,password_hash) VALUES(?,?,'teacher',?,?)").bind(username,name,salt,await passwordHash(password,salt)).run();
 return json({ok:true,password},201);
 }
 if(d.action==='reset_password'||d.action==='set_active'){
 if(!validId(d.id))return fail('无效编号');
 const target=await db.prepare("SELECT id FROM teachers WHERE id=? AND role='teacher'").bind(d.id).first();if(!target)return fail('教师不存在',404);
 if(d.action==='reset_password'){
 const password=random(20),salt=random(16);
 await db.batch([db.prepare('UPDATE teachers SET password_salt=?,password_hash=? WHERE id=?').bind(salt,await passwordHash(password,salt),d.id),db.prepare('DELETE FROM sessions WHERE teacher_id=?').bind(d.id)]);
 return json({ok:true,password});
 }
 if(typeof d.active!=='boolean')return fail('无效状态');
 await db.batch([db.prepare('UPDATE teachers SET active=? WHERE id=?').bind(Number(d.active),d.id),db.prepare('DELETE FROM sessions WHERE teacher_id=?').bind(d.id)]);return json({ok:true});
 }
 if(!validId(d.id))return fail('无效编号');
 const [cond,params]=scope(u);
 if(d.action==='assign'){
 if(d.teacher_id!==null&&(!validId(d.teacher_id)||!await db.prepare("SELECT id FROM teachers WHERE id=? AND role='teacher' AND active=1").bind(d.teacher_id).first()))return fail('请选择启用的教师');
 const result=await db.prepare("UPDATE feedback SET teacher_id=?,updated_at=datetime('now') WHERE id=? AND NOT EXISTS(SELECT 1 FROM teachers rt WHERE rt.id=feedback.teacher_id AND rt.role='admin')").bind(d.teacher_id,d.id).run();
 return result.meta.changes?json({ok:true}):fail('反馈不存在或为管理员专属反馈，不可转发。',409);
 }
 if(d.action==='status'){
 if(!statuses.includes(d.status))return fail('无效状态');
 const result=await db.prepare("UPDATE feedback AS f SET status=?,updated_at=datetime('now') WHERE id=? AND "+cond).bind(d.status,d.id,...params).run();
 return result.meta.changes?json({ok:true}):fail('反馈不存在或无权限',404);
 }
 if(d.action==='note'||d.action==='reply'){
 const body=typeof d.body==='string'?d.body.trim():'';
 if(!body||body.length>2000)return fail('请输入 1–2000 字的内容');
 const table=d.action==='note'?'feedback_notes':'feedback_replies';
 const result=await db.prepare('INSERT INTO '+table+'(feedback_id,author_id,body) SELECT f.id,?,? FROM feedback f WHERE f.id=? AND '+cond+(d.action==='reply'?' AND f.tracking_hash IS NOT NULL':'')).bind(u.id,body,d.id,...params).run();
 return result.meta.changes?json({ok:true},201):fail('反馈不存在、无权限或历史反馈无法查询回复',404);
 }
 return fail('未知操作');
 }catch{return fail('操作失败，请检查数据库配置',500);}
}
