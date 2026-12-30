import {actor,digest,random,json,fail,readBody,sameOrigin,validId} from '../lib/security.js';

const groups=['B','C','D'];
const courseId=1;
const lessonId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
const browserKey=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
const text=(s,max)=>typeof s==='string'?s.trim().slice(0,max+1):'';
const groupValid=g=>groups.includes(g);
const configured=e=>typeof e.TURNSTILE_SITE_KEY==='string'&&e.TURNSTILE_SITE_KEY.trim()&&typeof e.TURNSTILE_SECRET_KEY==='string'&&e.TURNSTILE_SECRET_KEY.trim()&&!/^[123]x0{5}/.test(e.TURNSTILE_SITE_KEY)&&!/^([123])x0{5}/.test(e.TURNSTILE_SECRET_KEY);
const courseQuery=db=>db.prepare('SELECT c.id,c.code,c.title,c.teacher_id,t.display_name AS teacher_name FROM lesson_courses c LEFT JOIN teachers t ON t.id=c.teacher_id WHERE c.id=?').bind(courseId).first();
const allowed=(u,c)=>u&&(u.role==='admin'||u.id===c?.teacher_id);
const sharedCourse=c=>({id:c.id,code:c.code,title:c.title,teacher_name:c.teacher_name});
async function points(db,id){return (await db.prepare('SELECT position,body FROM lesson_points WHERE lesson_id=? ORDER BY position').bind(id).all()).results}
async function verify(request,env,token){
  if(!configured(env))return 'unavailable';
  if(typeof token!=='string'||!token||token.length>2048)return 'invalid';
  try{
    const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(8000)});
    if(!r.ok)return 'unavailable';
    const d=await r.json();
    return d.success&&d.hostname===new URL(request.url).hostname&&d.action==='lesson_understanding'?'ok':'invalid';
  }catch{return 'unavailable'}
}
async function summary(db,id){
  const lesson=await db.prepare('SELECT id,course_id,group_code,title,enrollment,created_at,closed_at FROM lessons WHERE id=? AND course_id=?').bind(id,courseId).first();
  if(!lesson)return null;
  const [count,ratings,comments]=await db.batch([
    db.prepare('SELECT count(*) AS n FROM lesson_responses WHERE lesson_id=?').bind(id),
    db.prepare('SELECT p.position,p.body,COUNT(r.rating) AS responses,COALESCE(SUM(r.rating=2),0) AS understood,COALESCE(SUM(r.rating=1),0) AS partial,COALESCE(SUM(r.rating=0),0) AS not_understood FROM lesson_points p LEFT JOIN lesson_ratings r ON r.lesson_id=p.lesson_id AND r.position=p.position WHERE p.lesson_id=? GROUP BY p.position,p.body ORDER BY p.position').bind(id),
    db.prepare("SELECT comment,created_at FROM lesson_responses WHERE lesson_id=? AND comment<>'' ORDER BY created_at DESC LIMIT 100").bind(id)
  ]);
  return {lesson,total:count.results[0].n,points:ratings.results.map(p=>({...p,respondent_percent:p.responses?Math.round(1000*p.not_understood/p.responses)/10:null,class_percent:lesson.enrollment?Math.round(1000*p.not_understood/lesson.enrollment)/10:null,needs_review:p.responses>0&&p.not_understood*2>(lesson.enrollment||p.responses),denominator:lesson.enrollment?'enrollment':'responses'})),comments:comments.results};
}
export async function onRequestGet({request,env}){
  if(!env.DB)return fail('数据库不可用',503);
  try{
    const db=env.DB,url=new URL(request.url),view=url.searchParams.get('view')||'catalog',c=await courseQuery(db);
    if(!c)return fail('课程尚未配置',503);
    if(view==='catalog')return json({courses:[sharedCourse(c)],groups,sitekey:configured(env)?env.TURNSTILE_SITE_KEY:null});
    if(view==='current'){
      const group=url.searchParams.get('group');
      if(url.searchParams.get('course')!==String(courseId)||!groupValid(group))return fail('请选择课程和小组');
      const lesson=await db.prepare('SELECT l.id,l.group_code,l.title,l.created_at,m.baseline_id FROM lessons l LEFT JOIN lesson_publication_members m ON m.lesson_id=l.id WHERE l.course_id=? AND l.group_code=? AND l.closed_at IS NULL').bind(courseId,group).first();
      return json({lesson:lesson?{...lesson,points:await points(db,lesson.id)}:null});
    }
    const u=await actor(request,db);
    if(!u)return fail('请先登录',401);
    if(view==='access')return json({allowed:!!allowed(u,c)});
    if(!allowed(u,c))return fail('没有该课程权限',403);
    if(view==='teacher'){
      const group=url.searchParams.get('group')||'';
      if(group&&!groupValid(group))return fail('小组无效');
      const result=await db.prepare('SELECT l.id,l.group_code,l.title,l.enrollment,l.created_at,l.closed_at,(SELECT publication_id FROM lesson_publication_members WHERE lesson_id=l.id) AS publication_id,(SELECT baseline_id FROM lesson_publication_members WHERE lesson_id=l.id) AS baseline_id,(SELECT COUNT(*) FROM lesson_responses r WHERE r.lesson_id=l.id) AS total FROM lessons l WHERE l.course_id=?'+(group?' AND l.group_code=?':'')+' ORDER BY l.created_at DESC,l.id DESC LIMIT 100').bind(...(group?[courseId,group]:[courseId])).all();
      const g=await db.prepare('SELECT group_code,enrollment FROM lesson_groups WHERE course_id=? ORDER BY group_code').bind(courseId).all();
      const teachers=u.role==='admin'?(await db.prepare("SELECT id,username,display_name FROM teachers WHERE role='teacher' AND active=1 ORDER BY display_name").all()).results:[];
      return json({user:u,course:c,groups:g.results,lessons:result.results,teachers});
    }
    if(view==='summary'){
      const id=url.searchParams.get('id');
      if(!lessonId(id))return fail('课次无效');
      const data=await summary(db,id);
      return data?json(data):fail('课次不存在',404);
    }
    return fail('未知视图');
  }catch{return fail('课堂理解度模块不可用，请检查数据库迁移',503)}
}
async function respond(request,env,d){
  const db=env.DB;
  if(!lessonId(d.lesson_id)||!browserKey(d.browser_key)||!Array.isArray(d.ratings))return fail('评价格式无效');
  const comment=text(d.comment,500);
  if(comment.length>500||typeof d.comment!=='string')return fail('补充问题最多 500 字');
  const lesson=await db.prepare('SELECT id,closed_at FROM lessons WHERE id=? AND course_id=?').bind(d.lesson_id,courseId).first();
  if(!lesson||lesson.closed_at)return fail('本节课评价已结束，请刷新后选择最新课堂',409);
  const p=await points(db,d.lesson_id);
  if(d.ratings.length!==p.length||!p.length)return fail('请逐项选择理解程度');
  const ratingMap=new Map();
  for(const r of d.ratings){
    if(!r||!Number.isInteger(r.position)||![0,1,2].includes(r.rating)||ratingMap.has(r.position))return fail('评价格式无效');
    ratingMap.set(r.position,r.rating);
  }
  if(!p.every(q=>ratingMap.has(q.position)))return fail('知识点不匹配，请刷新');
  const respondentHash=await digest(d.lesson_id+':'+d.browser_key);
  if(await db.prepare('SELECT id FROM lesson_responses WHERE lesson_id=? AND respondent_hash=?').bind(d.lesson_id,respondentHash).first())return json({ok:true,already_submitted:true});
  const verdict=await verify(request,env,d.turnstile_token);
  if(verdict!=='ok')return fail(verdict==='unavailable'?'人机验证暂不可用':'人机验证未通过，请重新验证',verdict==='unavailable'?503:403);
  const tokenHash=await digest(d.turnstile_token);
  const id=random(16);
  try{
    const result=await db.batch([
      db.prepare('INSERT INTO lesson_responses(id,lesson_id,respondent_hash,turnstile_hash,comment) SELECT ?,id,?,?,? FROM lessons WHERE id=? AND closed_at IS NULL').bind(id,respondentHash,tokenHash,comment,d.lesson_id),
      ...p.map(q=>db.prepare('INSERT INTO lesson_ratings(response_id,lesson_id,position,rating) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM lesson_responses WHERE id=?)').bind(id,d.lesson_id,q.position,ratingMap.get(q.position),id))
    ]);
    if(!result[0].meta.changes)return fail('本节课评价已结束',409);
    return json({ok:true},201);
  }catch{
    if(await db.prepare('SELECT id FROM lesson_responses WHERE lesson_id=? AND respondent_hash=?').bind(d.lesson_id,respondentHash).first())return json({ok:true,already_submitted:true});
    return fail('提交失败或验证凭证已使用，请重新验证',409);
  }
}
export async function onRequestPost({request,env}){
  if(!env.DB)return fail('数据库不可用',503);
  if(!sameOrigin(request))return fail('请求来源无效',403);
  let d;try{d=await readBody(request)}catch{return fail('无效请求')}
  const db=env.DB;
  try{
    if(d.action==='respond')return await respond(request,env,d);
    const u=await actor(request,db),c=await courseQuery(db);
    if(!u)return fail('请先登录',401);
    if(!allowed(u,c))return fail('没有该课程权限',403);
    if(d.action==='assign_teacher'){
      if(u.role!=='admin')return fail('只有管理员可绑定教师',403);
      if(!validId(d.teacher_id)||!await db.prepare("SELECT id FROM teachers WHERE id=? AND role='teacher' AND active=1").bind(d.teacher_id).first())return fail('请选择启用的教师账号');
      await db.prepare('UPDATE lesson_courses SET teacher_id=? WHERE id=?').bind(d.teacher_id,courseId).run();
      return json({ok:true});
    }
    if(!c.teacher_id)return fail('请先由管理员绑定 AE 教师账号',409);
    if(d.action==='enrollments'){
      if(!d.values||typeof d.values!=='object'||Array.isArray(d.values))return fail('人数格式无效');
      const keys=Object.keys(d.values);
      if(keys.length!==3||!groups.every(g=>Object.hasOwn(d.values,g)&& (d.values[g]===null||Number.isInteger(d.values[g])&&d.values[g]>=1&&d.values[g]<=200)))return fail('各组人数须为 1–200 或留空');
      await db.batch(groups.map(g=>db.prepare('UPDATE lesson_groups SET enrollment=? WHERE course_id=? AND group_code=?').bind(d.values[g],courseId,g)));
      return json({ok:true});
    }
    if(d.action==='publish'){
      const title=text(d.title,100);
      if(!title||title.length>100||!Array.isArray(d.groups)||!d.groups.length||d.groups.length>3||!d.groups.every(groupValid)||new Set(d.groups).size!==d.groups.length)return fail('请填写课题并选择小组');
      if(!Array.isArray(d.points)||d.points.length<1||d.points.length>12)return fail('每节课需要 1–12 个知识点');
      const contents=d.points.map(x=>text(x,300));
      if(contents.some(x=>!x||x.length>300)||new Set(contents).size!==contents.length)return fail('知识点不能为空、重复或超过 300 字');
      const selected=(await db.prepare('SELECT group_code,enrollment FROM lesson_groups WHERE course_id=?').bind(courseId).all()).results;
      const publicationId=random(16);
      const statements=[db.prepare('INSERT INTO lesson_publications(id,course_id,title,created_by) VALUES(?,?,?,?)').bind(publicationId,courseId,title,u.id)],created=[];
      for(const group of d.groups){
        const id=random(16),headcount=selected.find(g=>g.group_code===group)?.enrollment??null;
        statements.push(db.prepare("UPDATE lessons SET closed_at=datetime('now') WHERE course_id=? AND group_code=? AND closed_at IS NULL").bind(courseId,group));
        statements.push(db.prepare('INSERT INTO lessons(id,course_id,group_code,title,enrollment,created_by) VALUES(?,?,?,?,?,?)').bind(id,courseId,group,title,headcount,u.id));
        statements.push(db.prepare('INSERT INTO lesson_publication_members(lesson_id,publication_id) VALUES(?,?)').bind(id,publicationId));
        contents.forEach((body,i)=>statements.push(db.prepare('INSERT INTO lesson_points(lesson_id,position,body) VALUES(?,?,?)').bind(id,i+1,body)));
        created.push({id,group_code:group});
      }
      await db.batch(statements);
      return json({ok:true,publication_id:publicationId,lessons:created},201);
    }
    if(d.action==='close'){
      if(!lessonId(d.id))return fail('课次无效');
      const result=await db.prepare("UPDATE lessons SET closed_at=datetime('now') WHERE id=? AND course_id=? AND closed_at IS NULL").bind(d.id,courseId).run();
      return result.meta.changes?json({ok:true}):fail('课次不存在或已结束',404);
    }
    return fail('未知操作');
  }catch{return fail('操作失败，请稍后重试',503)}
}
