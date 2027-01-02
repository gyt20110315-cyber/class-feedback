import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {digest,random} from '../functions/lib/security.js';
import {onRequestGet,onRequestPost} from '../functions/api/v31.js';
import {onRequestGet as admin} from '../functions/api/admin.js';
import {onRequestPost as receipt} from '../functions/api/receipt.js';
class D1{constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON')}prepare(sql){const d=this.db;function st(args=[]){return{bind:(...args)=>st(args),first:async()=>d.prepare(sql).get(...args)||null,all:async()=>({results:d.prepare(sql).all(...args)}),run:async()=>({meta:d.prepare(sql).run(...args)})}}return st()}async batch(s){return Promise.all(s.map(x=>x.all()))}}
const DB=new D1(),env={DB},db=DB.db,apply=f=>db.exec(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'));
for(const f of ['schema.sql','migrations/001_teacher_dashboard.sql','migrations/002_lesson_understanding.sql','migrations/003_lesson_insights.sql','migrations/004_v31.sql','migrations/004_v31.sql','migrations/005_v32.sql'])apply(f);
const cookies={};
for(const [id,role] of [[1,'admin'],[2,'teacher'],[3,'teacher']]){db.prepare('INSERT INTO teachers(id,username,display_name,role,password_salt,password_hash) VALUES(?,?,?,?,?,?)').run(id,'user'+id,'Teacher '+id,role,'salt','hash');const t=random();db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await digest(t),id,Math.floor(Date.now()/1000)+3600);cookies[id]='__Host-class_session='+t}
function req(path,user,body,origin='https://test.local'){return new Request('https://test.local'+path,{method:body?'POST':'GET',headers:{cookie:cookies[user]||'',...(body?{'Content-Type':'application/json',origin}:{})},...(body?{body:JSON.stringify(body)}:{})})}
async function call(user,body,query='',handler=body?onRequestPost:onRequestGet,origin){const r=await handler({request:req('/api/v31'+query,user,body,origin),env});return {status:r.status,data:await r.json()}}
const token=random();db.prepare("INSERT INTO feedback(category,subject,message,teacher_id,tracking_hash) VALUES('课堂问题','Physics','Question',2,?)").run(await digest(token));db.exec("INSERT INTO feedback(category,subject,message,teacher_id) VALUES('其他','Math','Question',3)");
const batch=(items,status)=>({action:'batch_status',items,status});
assert.equal((await call(0,null,'?view=templates')).status,401);
assert.equal((await call(2,batch([{id:1,status:'pending'},{id:2,status:'pending'}],'completed'))).status,409);
assert.equal(db.prepare('SELECT status FROM feedback WHERE id=1').get().status,'pending');
assert.equal((await call(2,batch([{id:1,status:'processing'}],'completed'))).status,409);
assert.equal((await call(2,batch([{id:1,status:'pending'}],'processing'))).status,200);
assert.equal((await call(2,batch([{id:1,status:'processing'}],'completed'),'',onRequestPost,'https://evil.local')).status,403);
assert.equal((await call(1,batch([{id:1,status:'processing'},{id:2,status:'pending'}],'completed'))).status,200);
const lookup=await call(0,{token},'',receipt);assert.equal(lookup.status,200);assert.deepEqual(lookup.data.events.map(e=>e.status),['processing','completed']);assert.ok(!JSON.stringify(lookup.data).includes('Teacher'));
assert.equal((await call(2,null,'?category=课堂问题&subject=Physics&days=7',admin)).data.count,1);
assert.equal((await call(2,null,'?priority=1',admin)).data.count,0);
assert.equal((await call(2,{action:'save_template',title:'Greeting',body:'Thanks'})).status,200);
const t=(await call(2,null,'?view=templates')).data.templates[0];assert.equal(t.body,'Thanks');
assert.equal((await call(3,null,'?view=templates')).data.templates.length,0);
assert.equal((await call(3,{action:'delete_template',id:t.id})).status,404);
assert.equal((await call(2,{action:'save_template',title:'Greeting',body:'Updated'})).status,200);
assert.equal((await call(2,null,'?view=templates')).data.templates[0].body,'Updated');
db.exec("UPDATE lesson_courses SET teacher_id=2 WHERE id=1; INSERT INTO lessons(id,course_id,group_code,title,enrollment,created_by,closed_at) VALUES('base',1,'B','Test',10,2,datetime('now')),('follow',1,'B','Test follow',10,2,NULL); INSERT INTO lesson_publications(id,course_id,title,created_by) VALUES('p1',1,'Test',2),('p2',1,'Follow',2); INSERT INTO lesson_publication_members(lesson_id,publication_id,baseline_id) VALUES('base','p1',NULL),('follow','p2','base'); INSERT INTO lesson_points(lesson_id,position,body) VALUES('base',1,'A'),('follow',1,'A'); INSERT INTO lesson_responses(id,lesson_id,respondent_hash,turnstile_hash) VALUES('r1','base','h1','t1'),('r2','follow','h2','t2'); INSERT INTO lesson_ratings(response_id,lesson_id,position,rating) VALUES('r1','base',1,0),('r2','follow',1,2)");
assert.equal((await call(3,null,'?view=trend&course=1&days=30')).status,404);
const tr=await call(2,null,'?view=trend&course=1&group=B&days=30');assert.equal(tr.status,200);const f=tr.data.rows.find(x=>x.id==='follow');assert.equal(f.baseline_n,1);assert.equal(f.baseline_yes,0);assert.equal(f.yes,1);assert.ok(!JSON.stringify(tr.data).includes('respondent_hash'));assert.equal((await call(2,null,'?view=trend&course=1&group=C&days=30')).data.rows.length,0);
console.log('PASS V3.1: migration rerun, role isolation, atomic stale/mixed batch, event timeline, filters, template ownership, aggregate follow-up and group scope');
