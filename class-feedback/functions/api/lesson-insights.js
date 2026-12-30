import {actor,random,json,fail,readBody,sameOrigin} from '../lib/security.js';
const idOK=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const statusOK=x=>['received','planned','completed'].includes(x);
const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const all=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const lesson=(db,id)=>one(db,'SELECT l.*,m.publication_id,m.baseline_id FROM lessons l LEFT JOIN lesson_publication_members m ON m.lesson_id=l.id WHERE l.id=?',id);
const course=(db,id)=>one(db,'SELECT * FROM lesson_courses WHERE id=?',id);
const allowed=(u,c)=>u&&c&&(u.role==='admin'||u.id===c.teacher_id);
const points=(db,id)=>all(db,'SELECT position,body FROM lesson_points WHERE lesson_id=? ORDER BY position',id);
async function aggregate(db,l){
 const p=await all(db,`SELECT p.position,p.body,COUNT(r.rating) AS responses,COALESCE(SUM(r.rating=2),0) AS understood,COALESCE(SUM(r.rating=1),0) AS partial,COALESCE(SUM(r.rating=0),0) AS not_understood FROM lesson_points p LEFT JOIN lesson_ratings r ON r.lesson_id=p.lesson_id AND r.position=p.position WHERE p.lesson_id=? GROUP BY p.position,p.body ORDER BY p.position`,l.id);
 const {n}=await one(db,'SELECT COUNT(*) AS n FROM lesson_responses WHERE lesson_id=?',l.id);
 return {id:l.id,group_code:l.group_code,title:l.title,enrollment:l.enrollment,total:n,closed_at:l.closed_at,points:p.map(x=>({...x,needs_review:x.responses>0&&x.not_understood*2>(l.enrollment||x.responses),respondent_percent:x.responses?Math.round(x.not_understood/x.responses*1000)/10:null,class_percent:l.enrollment?Math.round(x.not_understood/l.enrollment*1000)/10:null}))};
}
export async function onRequestGet({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 const db=env.DB,q=new URL(request.url).searchParams;
 try{
  if(q.get('view')==='updates'){
   const courseId=Number(q.get('course')),group=q.get('group');
   if(!Number.isSafeInteger(courseId)||courseId<1||!await one(db,'SELECT group_code FROM lesson_groups WHERE course_id=? AND group_code=?',courseId,group))return fail('请选择课程和小组');
   // Only explicitly published teacher text. Never return student comments or identities.
   const updates=await all(db,`SELECT l.title,l.group_code,u.status,u.body,u.updated_at FROM lesson_teacher_updates u JOIN lessons l ON l.id=u.lesson_id WHERE l.course_id=? AND l.group_code=? ORDER BY u.updated_at DESC,l.id LIMIT 20`,courseId,group);
   return json({updates});
  }
  const u=await actor(request,db);if(!u)return fail('请先登录',401);
  const id=q.get('id');if(!idOK(id))return fail('课次无效');
  const l=await lesson(db,id);if(!l)return fail('课次不存在',404);
  if(!allowed(u,await course(db,l.course_id)))return fail('没有该课程权限',403);
  const batch=l.publication_id?await all(db,'SELECT l.* FROM lessons l JOIN lesson_publication_members m ON m.lesson_id=l.id WHERE m.publication_id=? AND l.course_id=? ORDER BY l.group_code',l.publication_id,l.course_id):[l];
  const child=await one(db,'SELECT lesson_id FROM lesson_publication_members WHERE baseline_id=?',l.id);
  const baseline=l.baseline_id?await lesson(db,l.baseline_id):l;
  const followup=l.baseline_id?l:child?await lesson(db,child.lesson_id):null;
  const update=await one(db,'SELECT status,body,updated_at FROM lesson_teacher_updates WHERE lesson_id=?',l.id);
  return json({publication_id:l.publication_id,groups:await Promise.all(batch.map(x=>aggregate(db,x))),baseline:followup?await aggregate(db,baseline):null,followup:followup?await aggregate(db,followup):null,update: update||null,can_retest:!!l.closed_at&&!l.baseline_id&&!child});
 }catch{return fail('课堂分析模块不可用，请检查数据库迁移',503)}
}
export async function onRequestPost({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 if(!sameOrigin(request))return fail('请求来源无效',403);
 const db=env.DB;let d;try{d=await readBody(request)}catch{return fail('无效请求')}
 try{
  const u=await actor(request,db);if(!u)return fail('请先登录',401);
  if(!idOK(d.id))return fail('课次无效');
  const l=await lesson(db,d.id);if(!l)return fail('课次不存在',404);
  if(!allowed(u,await course(db,l.course_id)))return fail('没有该课程权限',403);
  if(d.action==='update'){
   const body=typeof d.body==='string'?d.body.trim():'';
   if(!statusOK(d.status)||!body||body.length>1000)return fail('请输入 1–1000 字的公开回应');
   await db.prepare(`INSERT INTO lesson_teacher_updates(lesson_id,status,body,updated_by) VALUES(?,?,?,?) ON CONFLICT(lesson_id) DO UPDATE SET status=excluded.status,body=excluded.body,updated_by=excluded.updated_by,updated_at=datetime('now')`).bind(l.id,d.status,body,u.id).run();
   return json({ok:true});
  }
  if(d.action==='withdraw'){
   await db.prepare('DELETE FROM lesson_teacher_updates WHERE lesson_id=?').bind(l.id).run();return json({ok:true});
  }
  if(d.action==='retest'){
   if(!l.closed_at||l.baseline_id||await one(db,'SELECT lesson_id FROM lesson_publication_members WHERE baseline_id=?',l.id))return fail('请先结束原课次，每个原课次只允许一次复讲评价',409);
   if(await one(db,'SELECT id FROM lessons WHERE course_id=? AND group_code=? AND closed_at IS NULL',l.course_id,l.group_code))return fail('该小组仍有开放课次，请先结束该课次',409);
   const content=await points(db,l.id);
   if(!content.length)return fail('没有知识点');
   const pub=random(16),newId=random(16);
   const enrollment=(await one(db,'SELECT enrollment FROM lesson_groups WHERE course_id=? AND group_code=?',l.course_id,l.group_code))?.enrollment??null;
   const title=l.title; // no translation of teacher-authored content
   try{
    await db.batch([
     db.prepare('INSERT INTO lesson_publications(id,course_id,title,created_by) VALUES(?,?,?,?)').bind(pub,l.course_id,title,u.id),
     db.prepare('INSERT INTO lessons(id,course_id,group_code,title,enrollment,created_by) VALUES(?,?,?,?,?,?)').bind(newId,l.course_id,l.group_code,title,enrollment,u.id),
     db.prepare('INSERT INTO lesson_publication_members(lesson_id,publication_id,baseline_id) VALUES(?,?,?)').bind(newId,pub,l.id),
     ...content.map(p=>db.prepare('INSERT INTO lesson_points(lesson_id,position,body) VALUES(?,?,?)').bind(newId,p.position,p.body))
    ]);
   }catch{return fail('复讲评价已存在或该组仍有开放课次',409)}
   return json({ok:true,id:newId},201);
  }
  return fail('未知操作');
 }catch{return fail('操作失败，请稍后重试',503)}
}
