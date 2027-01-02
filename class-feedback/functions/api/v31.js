import {actor,json,fail,readBody,sameOrigin,validId} from '../lib/security.js';
const statuses=['pending','processing','completed'];
async function trend(db,u,url){
 const course=Number(url.searchParams.get('course')||1),days=Number(url.searchParams.get('days')||30),group=url.searchParams.get('group')||'';
 if(!validId(course)||![7,30,90].includes(days)||group.length>20)return fail('无效筛选');
 const c=await db.prepare('SELECT id,code,title FROM lesson_courses WHERE id=? AND (? OR teacher_id=?)').bind(course,Number(u.role==='admin'),u.id).first();
 if(!c)return fail('课程不存在或无权限',404);
 const {results}=await db.prepare(`WITH recent AS (
 SELECT l.id,l.title,l.group_code,l.enrollment,l.created_at,l.closed_at,m.baseline_id FROM lessons l
 LEFT JOIN lesson_publication_members m ON m.lesson_id=l.id
 WHERE l.course_id=? AND (?='' OR l.group_code=?) AND l.created_at>=datetime('now',?) ORDER BY l.created_at DESC,l.id DESC LIMIT 100
 ), relevant AS (SELECT id FROM recent UNION SELECT b.id FROM recent r JOIN lessons b ON b.id=r.baseline_id AND b.course_id=? AND b.group_code=r.group_code),
 counts AS (SELECT lesson_id,position,COUNT(*) AS n,SUM(rating=0) AS no,SUM(rating=1) AS partial,SUM(rating=2) AS yes FROM lesson_ratings WHERE lesson_id IN (SELECT id FROM relevant) GROUP BY lesson_id,position)
 SELECT r.*,p.position,p.body,COALESCE(a.n,0) AS n,COALESCE(a.no,0) AS no,COALESCE(a.partial,0) AS partial,COALESCE(a.yes,0) AS yes,
 CASE WHEN bp.body=p.body THEN COALESCE(b.n,0) END AS baseline_n,
 CASE WHEN bp.body=p.body THEN COALESCE(b.yes,0) END AS baseline_yes,
 CASE WHEN bp.body=p.body THEN COALESCE(b.no,0) END AS baseline_no,
 bl.enrollment AS baseline_enrollment
 FROM recent r JOIN lesson_points p ON p.lesson_id=r.id LEFT JOIN counts a ON a.lesson_id=r.id AND a.position=p.position
 LEFT JOIN lessons bl ON bl.id=r.baseline_id AND bl.course_id=? AND bl.group_code=r.group_code
 LEFT JOIN lesson_points bp ON bp.lesson_id=bl.id AND bp.position=p.position
 LEFT JOIN counts b ON b.lesson_id=bl.id AND b.position=p.position ORDER BY r.created_at DESC,r.id DESC,p.position`).bind(course,group,group,'-'+days+' days',course,course).all();
 return json({course:c,rows:results,limit:100,days});
}
export async function onRequestGet({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 try{const db=env.DB,u=await actor(request,db);if(!u)return fail('请先登录',401);
 const url=new URL(request.url),view=url.searchParams.get('view');
 if(view==='trend')return await trend(db,u,url);
 if(view==='templates'){const {results}=await db.prepare('SELECT id,title,body FROM teacher_reply_templates WHERE teacher_id=? ORDER BY title LIMIT 50').bind(u.id).all();return json({templates:results});}
 return fail('未知视图');
 }catch{return fail('读取失败，请检查 V3.1 数据库迁移',500)}
}
export async function onRequestPost({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 if(!sameOrigin(request))return fail('请求来源无效',403);
 let d;try{d=await readBody(request)}catch{return fail('无效请求')}
 try{const db=env.DB,u=await actor(request,db);if(!u)return fail('请先登录',401);
 if(d.action==='batch_status'){
 const items=d.items;
 if(!statuses.includes(d.status)||!Array.isArray(items)||!items.length||items.length>20||items.some(x=>!x||!validId(x.id)||!statuses.includes(x.status))||new Set(items.map(x=>x.id)).size!==items.length)return fail('无效批量选择');
 const clause=items.map(()=>'(id=? AND status=?)').join(' OR '),args=items.flatMap(x=>[x.id,x.status]),scope=u.role==='admin'?'1=1':'teacher_id=? AND NOT EXISTS(SELECT 1 FROM admin_private_feedback ap WHERE ap.feedback_id=feedback.id)',sa=u.role==='admin'?[]:[u.id];
 const r=await db.prepare(`UPDATE feedback SET status=?,updated_at=datetime('now') WHERE (${clause}) AND ${scope} AND (SELECT COUNT(*) FROM feedback WHERE (${clause}) AND ${scope})=?`).bind(d.status,...args,...sa,...args,...sa,items.length).run();
 return r.meta.changes===items.length?json({ok:true,count:items.length}):fail('选择已变更或无权限，请刷新列表后再试',409);
 }
 if(d.action==='save_template'){
 const title=typeof d.title==='string'?d.title.trim():'',body=typeof d.body==='string'?d.body.trim():'';
 if(!title||title.length>80||!body||body.length>2000)return fail('模板名称或内容无效');
 const r=await db.prepare(`INSERT INTO teacher_reply_templates(teacher_id,title,body)
 SELECT ?,?,? WHERE (SELECT COUNT(*) FROM teacher_reply_templates WHERE teacher_id=?)<50 OR EXISTS(SELECT 1 FROM teacher_reply_templates WHERE teacher_id=? AND title=?)
 ON CONFLICT(teacher_id,title) DO UPDATE SET body=excluded.body,updated_at=datetime('now')`).bind(u.id,title,body,u.id,u.id,title).run();
 return r.meta.changes?json({ok:true}):fail('模板最多保存 50 条',409);
 }
 if(d.action==='delete_template'){
 if(!validId(d.id))return fail('无效编号');
 const r=await db.prepare('DELETE FROM teacher_reply_templates WHERE id=? AND teacher_id=?').bind(d.id,u.id).run();
 return r.meta.changes?json({ok:true}):fail('模板不存在或无权限',404);
 }
 return fail('未知操作');
 }catch{return fail('操作失败，请检查 V3.1 数据库迁移',500)}
}
