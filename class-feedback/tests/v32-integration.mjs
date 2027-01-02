import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {digest,random,passwordHash} from '../functions/lib/security.js';
import {onRequestPost as change} from '../functions/api/accounts.js';
import {onRequestGet as list,onRequestPost as admin} from '../functions/api/admin.js';
import {onRequestPost as batch} from '../functions/api/v31.js';
import {onRequestPost as visit,onRequestGet as monitor} from '../functions/api/monitor.js';
class D1{
 constructor(){this.db=new DatabaseSync(':memory:');this.db.exec('PRAGMA foreign_keys=ON')}
 prepare(sql){const db=this.db;function s(args=[]){return{bind:(...a)=>s(a),first:async()=>db.prepare(sql).get(...args)||null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>({meta:db.prepare(sql).run(...args)}),execute:()=>{const st=db.prepare(sql);return st.columns().length?{results:st.all(...args)}:{meta:st.run(...args)}}}}return s()}
 async batch(st){this.db.exec('BEGIN');try{const r=st.map(x=>x.execute());this.db.exec('COMMIT');return r}catch(e){this.db.exec('ROLLBACK');throw e}}
}
const DB=new D1(),env={DB},db=DB.db,apply=f=>db.exec(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'));
for(const f of ['schema.sql','migrations/001_teacher_dashboard.sql','migrations/002_lesson_understanding.sql','migrations/003_lesson_insights.sql','migrations/004_v31.sql'])apply(f);
const cookies={},pw='original-test-password-123';
for(const [id,role] of [[1,'admin'],[2,'teacher'],[3,'admin']]){
 const salt=random(16);db.prepare('INSERT INTO teachers(id,username,display_name,role,password_salt,password_hash) VALUES(?,?,?,?,?,?)').run(id,'user'+id,'User '+id,role,salt,await passwordHash(pw,salt));
 const t=random();db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await digest(t),id,Math.floor(Date.now()/1000)+3600);cookies[id]='__Host-class_session='+t;
}
db.exec("INSERT INTO feedback(category,subject,message,teacher_id) VALUES('其他','private','private admin feedback',3),('其他','ordinary','ordinary feedback',2)");
apply('migrations/005_v32.sql');apply('migrations/005_v32.sql');
function req(path,id,body,origin='https://test.local'){return new Request('https://test.local'+path,{method:body?'POST':'GET',headers:{cookie:cookies[id]||'',...(body?{'Content-Type':'application/json',origin}:{})},...(body?{body:JSON.stringify(body)}:{})})}
async function call(h,path,id,body,origin){const r=await h({request:req(path,id,body,origin),env});return {status:r.status,data:await r.json()}}
const edit=(id,body,origin)=>call(change,'/api/accounts',id,{confirm_password:pw,...body},origin);
assert.equal((await edit(2,{id:1,action:'role',role:'teacher'})).status,403);
assert.equal((await edit(1,{id:2,action:'role',role:'admin'},'https://evil.test')).status,403);
assert.equal((await edit(1,{id:2,action:'password',password:'new password example 2027',confirm_password:'incorrect-password-123'})).status,403);
assert.equal((await edit(1,{id:3,action:'role',role:'teacher'})).status,200);
assert.equal((await call(list,'/api/admin',3)).status,401);
assert.equal(db.prepare('SELECT role FROM teachers WHERE id=3').get().role,'teacher');
const t=random();db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(await digest(t),3,Math.floor(Date.now()/1000)+3600);cookies[3]='__Host-class_session='+t;
assert.equal((await call(list,'/api/admin?view=detail&id=1',3)).status,404);
assert.equal((await call(batch,'/api/v31',3,{action:'batch_status',items:[{id:1,status:'pending'}],status:'completed'})).status,409);
assert.equal((await call(admin,'/api/admin',1,{action:'assign',id:1,teacher_id:2})).status,409);
assert.equal((await edit(1,{id:1,action:'role',role:'teacher'})).status,409);
assert.equal((await edit(1,{id:1,action:'active',active:false})).status,409);
assert.equal((await edit(1,{id:2,action:'password',password:'new password example 2027'})).status,200);
assert.equal((await call(list,'/api/admin',2)).status,401);
const login=await call(admin,'/api/admin',0,{action:'login',username:'user2',password:'new password example 2027'});assert.equal(login.status,200);
assert.equal((await call(admin,'/api/admin',0,{action:'login',username:'user2',password:pw})).status,401);
assert.equal(db.prepare('SELECT COUNT(*) n FROM echo_account_audit').get().n,2);
assert.equal((await call(monitor,'/api/monitor',0)).status,401);
assert.equal((await call(monitor,'/api/monitor',3)).status,403);
const session=random(16),event=random(16);const v={type:'visit',page:'home',session,event,load_ms:240};
assert.equal((await call(visit,'/api/monitor',0,v,'https://evil.test')).status,403);
assert.equal((await call(visit,'/api/monitor',0,{...v,page:'https://evil.test/?token=private'})).status,400);
assert.equal((await call(visit,'/api/monitor',0,v)).status,200);
assert.equal((await call(visit,'/api/monitor',0,v)).status,200);
assert.equal((await call(visit,'/api/monitor',0,{type:'heartbeat',page:'home',session})).status,200);
const summary=await call(monitor,'/api/monitor',1);assert.equal(summary.status,200);assert.equal(summary.data.online,1);assert.equal(summary.data.views,1);assert.equal(summary.data.avg_load,240);
const records=await call(monitor,'/api/monitor?view=records',1);assert.equal(records.data.records.length,1);assert.ok(!JSON.stringify(records.data).includes(session));assert.ok(!JSON.stringify(records.data).includes(event));assert.ok(!('event_hash' in records.data.records[0]));
assert.equal((await call(monitor,'/api/monitor?view=cloudflare',1)).data.configured,false);
assert.equal((await call(monitor,'/api/monitor?view=audit',1)).data.records.length,2);
// New private records stay private after demotion; promotion doesn't reclassify ordinary feedback on migration rerun.
assert.equal((await edit(1,{id:2,action:'role',role:'admin'})).status,200);apply('migrations/005_v32.sql');
assert.equal(db.prepare('SELECT COUNT(*) n FROM admin_private_feedback').get().n,1);
assert.equal((await edit(1,{id:1,action:'password',generate:true})).data.self_relogin,true);
assert.equal((await call(monitor,'/api/monitor',1)).status,401);
console.log('PASS V3.2: role/CSRF guards, reauthentication, last admin, private feedback after demotion, session revocation, audit, opt-in endpoint event validation, deduplication, aggregate/paged records, missing Cloudflare config');
