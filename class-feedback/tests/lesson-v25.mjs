import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {onRequestGet,onRequestPost} from '../functions/api/lessons.js';
import {onRequestGet as insightsGet,onRequestPost as insightsPost} from '../functions/api/lesson-insights.js';
import {digest,random} from '../functions/lib/security.js';

class D1{
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON')}
 prepare(sql){const db=this.db;function stmt(args=[]){return {bind:(...a)=>stmt(a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:db.prepare(sql).run(...args)}),execute:()=>{const s=db.prepare(sql);return s.columns().length?{results:s.all(...args)}:{meta:s.run(...args)}}}}return stmt()}
 async batch(stmts){this.db.exec('BEGIN');try{const result=stmts.map(s=>s.execute());this.db.exec('COMMIT');return result}catch(e){this.db.exec('ROLLBACK');throw e}}
}
const db=new D1(),env={DB:db,TURNSTILE_SITE_KEY:'mock-sitekey',TURNSTILE_SECRET_KEY:'mock-secret'};
for(const path of ['schema.sql','migrations/001_teacher_dashboard.sql','migrations/002_lesson_understanding.sql'])db.db.exec(fs.readFileSync(new URL('../'+path,import.meta.url),'utf8'));
// Idempotent migration, existing accounts and feedback preserved.
db.db.exec("INSERT INTO feedback(category,subject,message) VALUES('其他','old','old feedback')");
db.db.exec(fs.readFileSync(new URL('../migrations/002_lesson_understanding.sql',import.meta.url),'utf8'));
assert.equal(db.db.prepare('SELECT count(*) AS n FROM feedback').get().n,1);
const cookies={};
for(const [id,u,display,role] of [[1,'admin','Admin','admin'],[2,'miss_b','Benjamin','teacher'],[3,'other','Other','teacher']]){
 db.db.prepare('INSERT INTO teachers(id,username,display_name,role,password_salt,password_hash) VALUES(?,?,?,?,?,?)').run(id,u,display,role,'salt','hash');
 const tok=random();db.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await digest(tok),id,Math.floor(Date.now()/1000)+3600);cookies[u]='__Host-class_session='+tok;
}
const legacy='f'.repeat(32);
db.db.prepare("INSERT INTO lessons(id,course_id,group_code,title,created_by,closed_at) VALUES(?,1,'B','Legacy lesson',2,datetime('now'))").run(legacy);
db.db.prepare('INSERT INTO lesson_points VALUES(?,1,?)').run(legacy,'Legacy point');
for(let i=0;i<2;i++)db.db.exec(fs.readFileSync(new URL('../migrations/003_lesson_insights.sql',import.meta.url),'utf8'));
assert.equal(db.db.prepare('SELECT body FROM lesson_points WHERE lesson_id=?').get(legacy).body,'Legacy point');
let verificationCalls=0;
globalThis.fetch=async(url,opt)=>{assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');const d=JSON.parse(opt.body);assert.equal(d.secret,env.TURNSTILE_SECRET_KEY);verificationCalls++;return Response.json({success:d.response!=='bad',hostname:d.response==='wrong-host'?'other.test':'class.test',action:d.response==='wrong-action'?'student_feedback':'lesson_understanding'})};
async function req(query='',data=null,user='',origin='https://class.test'){
 const r=new Request('https://class.test/api/lessons'+query,{method:data?'POST':'GET',headers:{...(data?{'Content-Type':'application/json',origin}:{}),...(user?{cookie:cookies[user]}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const res=await (data?onRequestPost:onRequestGet)({request:r,env});return {status:res.status,data:await res.json()};
}
const post=(data,user)=>req('',data,user);
assert.equal((await req('?view=teacher')).status,401);
assert.equal((await req('?view=teacher',null,'other')).status,403);
assert.equal((await post({action:'assign_teacher',teacher_id:2},'other')).status,403);
assert.equal((await post({action:'assign_teacher',teacher_id:2},'admin')).status,200);
assert.equal((await req('?view=access',null,'miss_b')).data.allowed,true);
assert.equal((await req('?view=access',null,'other')).data.allowed,false);
assert.equal((await post({action:'enrollments',values:{B:4,C:null,D:3}},'miss_b')).status,200);
assert.equal((await post({action:'publish',title:'Essay',groups:['B'],points:['x','x']},'miss_b')).status,400);
assert.equal((await post({action:'publish',title:'Essay',groups:['B'],points:['x']},'other')).status,403);
const published=await post({action:'publish',title:'Essay writing',groups:['B','C','D'],points:['Thesis statement','Evidence and reasoning']},'miss_b');
assert.equal(published.status,201);
const ids=Object.fromEntries(published.data.lessons.map(x=>[x.group_code,x.id]));
assert.equal(new Set(Object.values(ids)).size,3);
for(const group of ['B','C','D']){
 const current=await req('?view=current&course=1&group='+group);
 assert.equal(current.data.lesson.id,ids[group]);assert.equal(current.data.lesson.points.length,2);
}
const rating=(group,key,token,a=0,b=2,comment='')=>({action:'respond',lesson_id:ids[group],browser_key:key,ratings:[{position:1,rating:a},{position:2,rating:b}],comment,turnstile_token:token});
const key1=random();
assert.equal((await post(rating('B',key1,'bad'))).status,403);
assert.equal((await post(rating('B',key1,'wrong-host'))).status,403);
assert.equal((await post(rating('B',key1,'wrong-action'))).status,403);
assert.equal((await req('',rating('B',key1,'token1'),'', 'https://evil.test')).status,403);
assert.equal((await post({...rating('B',key1,'token1'),ratings:[{position:1,rating:0}]})).status,400);
assert.equal((await post(rating('B',key1,'token1',0,1,'Could you explain again?'))).status,201);
const prior=verificationCalls;
assert.equal((await post(rating('B',key1,'token1'))).data.already_submitted,true);
assert.equal(verificationCalls,prior);
assert.equal((await post(rating('B',random(),'token1'))).status,409);
await post(rating('B',random(),'token2',0,2));
const sb=await req('?view=summary&id='+ids.B,null,'miss_b');
assert.equal(sb.data.total,2);
assert.deepEqual(sb.data.points.map(p=>[p.not_understood,p.partial,p.understood]),[[2,0,0],[0,1,1]]);
assert.equal(sb.data.points[0].respondent_percent,100);
assert.equal(sb.data.points[0].class_percent,50);
assert.equal(sb.data.points[0].needs_review,false); // strict >50%, known enrollment
assert.equal(sb.data.comments[0].comment,'Could you explain again?');
await post(rating('B',random(),'token3',0,2));
assert.equal((await req('?view=summary&id='+ids.B,null,'miss_b')).data.points[0].needs_review,true);
await post(rating('C',random(),'token4',0,2));
await post(rating('C',random(),'token5',2,0));
assert.equal((await req('?view=summary&id='+ids.C,null,'miss_b')).data.points[0].needs_review,false);
await post(rating('C',random(),'token6',0,2));
const sc=(await req('?view=summary&id='+ids.C,null,'miss_b')).data;
assert.equal(sc.points[0].denominator,'responses');assert.equal(sc.points[0].needs_review,true);assert.equal(sc.points[0].respondent_percent,66.7);
assert.equal((await req('?view=summary&id='+ids.D,null,'miss_b')).data.total,0);
assert.equal((await req('?view=summary&id='+ids.B,null,'other')).status,403);
assert.equal((await req('?view=summary&id='+ids.B)).status,401);
assert.equal((await req('?view=teacher&group=C',null,'miss_b')).data.lessons.length,1);
const next=await post({action:'publish',title:'Paragraphs',groups:['B'],points:['Topic sentence']},'miss_b');
assert.equal(next.status,201);
assert.notEqual((await req('?view=current&course=1&group=B')).data.lesson.id,ids.B);
assert.equal((await post(rating('B',random(),'token7'))).status,409);
assert.equal((await req('?view=summary&id='+ids.B,null,'miss_b')).data.total,3);
assert.equal((await req('?view=current&course=1&group=C')).data.lesson.id,ids.C);
assert.equal((await post({action:'close',id:ids.C},'miss_b')).status,200);
assert.equal((await req('?view=current&course=1&group=C')).data.lesson,null);
console.log('PASS: AE ownership, B/C/D independent publication, enrollment snapshots, anonymous per-browser deduplication, shared token replay protection, Turnstile action/host, exact rating sets, three-level counts, strict >50%, no-data, history and closing');

async function insights(query='',data=null,user='',origin='https://class.test'){
 const r=new Request('https://class.test/api/lesson-insights'+query,{method:data?'POST':'GET',headers:{...(data?{'Content-Type':'application/json',origin}:{}),...(user?{cookie:cookies[user]}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const res=await (data?insightsPost:insightsGet)({request:r,env});return {status:res.status,data:await res.json()};
}
assert.equal((await insights('?id='+ids.B)).status,401);
assert.equal((await insights('?id='+legacy,null,'miss_b')).data.groups.length,1);
assert.equal((await insights('?id='+legacy,null,'miss_b')).data.publication_id,null);
assert.equal((await insights('?id='+ids.B,null,'other')).status,403);
let report=await insights('?id='+ids.B,null,'miss_b');
assert.equal(report.status,200);
assert.deepEqual(report.data.groups.map(g=>g.group_code),['B','C','D']);
assert.equal(report.data.groups[0].total,3);
assert.equal(report.data.groups[2].points[0].respondent_percent,null);
assert.equal((await insights('',{action:'update',id:ids.B,status:'planned',body:'More examples'},'other')).status,403);
assert.equal((await insights('',{action:'update',id:ids.B,status:'planned',body:'More examples'},'miss_b','https://evil.test')).status,403);
assert.equal((await insights('',{action:'update',id:ids.B,status:'planned',body:'More examples'},'miss_b')).status,200);
const updates=(await insights('?view=updates&course=1&group=B')).data.updates;
assert.equal(updates[0].body,'More examples');
assert.equal(updates[0].comment,undefined);
assert.equal((await insights('?view=updates&course=1&group=C')).data.updates.length,0);
assert.equal((await insights('',{action:'withdraw',id:ids.B},'miss_b')).status,200);
assert.equal((await insights('?view=updates&course=1&group=B')).data.updates.length,0);
assert.equal((await insights('',{action:'retest',id:ids.B},'miss_b')).status,409); // another lesson open
assert.equal((await post({action:'close',id:next.data.lessons[0].id},'miss_b')).status,200);
const retest=await insights('',{action:'retest',id:ids.B},'miss_b');
assert.equal(retest.status,201);
const current=(await req('?view=current&course=1&group=B')).data.lesson;
assert.equal(current.baseline_id,ids.B);
assert.deepEqual(current.points.map(x=>x.body),['Thesis statement','Evidence and reasoning']);
assert.equal((await insights('',{action:'retest',id:ids.B},'miss_b')).status,409);
assert.equal((await post({...rating('B',random(),'token-retest',2,2),lesson_id:retest.data.id})).status,201);
report=await insights('?id='+ids.B,null,'miss_b');
assert.equal(report.data.baseline.total,3);
assert.equal(report.data.followup.total,1);
assert.equal(report.data.followup.points[0].respondent_percent,0);
assert.equal((await insights('?id='+retest.data.id,null,'miss_b')).data.baseline.id,ids.B);
console.log('PASS V2.5: batch group comparison, permission isolation, public updates, withdrawal, follow-up linking, independent samples');
