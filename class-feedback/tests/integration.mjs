import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {onRequestGet,onRequestPost} from '../functions/api/admin.js';
import {onRequestGet as feedbackConfig,onRequestPost as submit} from '../functions/api/feedback.js';
import {onRequestPost as receipt} from '../functions/api/receipt.js';
import {passwordHash,random} from '../functions/lib/security.js';
class D1 {
 constructor(){this.db=new DatabaseSync(':memory:')}
 prepare(sql){const d=this.db;function stmt(args=[]){return {bind:(...a)=>stmt(a),first:async()=>d.prepare(sql).get(...args)||null,all:async()=>({results:d.prepare(sql).all(...args)}),run:async()=>({meta:d.prepare(sql).run(...args)})}}return stmt()}
 async batch(statements){this.db.exec('BEGIN');try{const out=[];for(const s of statements){try{out.push(await s.all())}catch(e){throw e}}this.db.exec('COMMIT');return out}catch(e){this.db.exec('ROLLBACK');throw e}}
}
const db=new D1(),env={DB:db,TURNSTILE_SITE_KEY:'mock-site-key',TURNSTILE_SECRET_KEY:'mock-secret-key'};
const used=new Set();
let challengeCalls=0;
globalThis.fetch=async(url,options)=>{
 assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
 const d=JSON.parse(options.body);assert.equal(d.secret,env.TURNSTILE_SECRET_KEY);challengeCalls++;
 if(d.response==='network-error')throw Error('offline');
 if(d.response==='wrong-host')return Response.json({success:true,hostname:'elsewhere.test',action:'student_feedback'});
 if(d.response==='wrong-action')return Response.json({success:true,hostname:'class.test',action:'other'});
 if(d.response!=='valid-token'||used.has(d.response))return Response.json({success:false});
 used.add(d.response);return Response.json({success:true,hostname:'class.test',action:'student_feedback'});
};
db.db.exec(fs.readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
db.db.exec("INSERT INTO feedback(category,subject,message) VALUES ('其他','旧课程','旧的反馈')");
db.db.exec(fs.readFileSync(new URL('../migrations/001_teacher_dashboard.sql',import.meta.url),'utf8'));
assert.equal(db.db.prepare('SELECT message FROM feedback WHERE id=1').get().message,'旧的反馈');
assert.equal(db.db.prepare('SELECT status FROM feedback WHERE id=1').get().status,'pending');
const salt=random(16),pw=random(20);
db.db.prepare("INSERT INTO teachers(username,display_name,role,password_salt,password_hash) VALUES ('admin','管理员','admin',?,?)").run(salt,await passwordHash(pw,salt));
function req(path,body,cookie='',origin='https://class.test'){return new Request('https://class.test'+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',origin}:{}),...(cookie?{cookie}:{}),'CF-Connecting-IP':'192.0.2.1'},...(body?{body:JSON.stringify(body)}:{})})}
async function call(body,cookie='',query='',origin){const request=req('/api/admin'+query,body,cookie,origin);const r=await (body?onRequestPost:onRequestGet)({request,env});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
async function student(path,body,handler){const r=await handler({request:req(path,body),env});return {status:r.status,data:await r.json().catch(()=>null)}}
assert.equal((await call(null)).status,401);
assert.equal((await call({action:'login',username:'admin',password:pw},'','','https://evil.test')).status,403);
const admin=await call({action:'login',username:'admin',password:pw});assert.equal(admin.status,200);
const a=await call({action:'create_teacher',username:'teacher_a',display_name:'教师 A'},admin.cookie);assert.equal(a.status,201);
const b=await call({action:'create_teacher',username:'teacher_b',display_name:'教师 B'},admin.cookie);assert.equal(b.status,201);
const t1=await call({action:'login',username:'teacher_a',password:a.data.password}),t2=await call({action:'login',username:'teacher_b',password:b.data.password});assert.equal(t1.status,200);assert.equal(t2.status,200);
const draft={category:'课堂问题',subject:'物理',message:'测试反馈'};
const config=await feedbackConfig({env});assert.equal(config.status,200);assert.deepEqual(await config.json(),{sitekey:'mock-site-key'});
assert.equal(feedbackConfig({env:{DB:db}}).status,503);
assert.equal((await submit({request:req('/api/feedback',draft),env:{DB:db}})).status,503);
assert.equal((await submit({request:req('/api/feedback',{...draft,turnstile_token:'valid-token'},'','https://other.test'),env})).status,403);
assert.equal((await student('/api/feedback',draft,submit)).status,403);
assert.equal(challengeCalls,0);
for(const token of ['bad-token','wrong-host','wrong-action'])assert.equal((await student('/api/feedback',{...draft,turnstile_token:token},submit)).status,403);
assert.equal((await student('/api/feedback',{...draft,turnstile_token:'network-error'},submit)).status,503);
assert.equal(db.db.prepare('SELECT COUNT(*) AS n FROM feedback').get().n,1);
const create=await student('/api/feedback',{...draft,turnstile_token:'valid-token'},submit);assert.equal(create.status,201);assert.match(create.data.tracking_token,/^[a-f0-9]{64}$/);
assert.equal((await student('/api/feedback',{...draft,turnstile_token:'valid-token'},submit)).status,403);
assert.equal(db.db.prepare('SELECT COUNT(*) AS n FROM feedback').get().n,2);
assert.equal((await call(null,t1.cookie)).data.stats.total,0);
assert.equal((await call({action:'assign',id:2,teacher_id:t1.data.user.id},admin.cookie)).status,200);
assert.equal((await call(null,t1.cookie)).data.feedback.length,1);
assert.equal((await call(null,t2.cookie,'?view=detail&id=2')).status,404);
assert.equal((await call({action:'status',id:2,status:'completed'},t2.cookie)).status,404);
assert.equal((await call({action:'assign',id:2,teacher_id:t2.data.user.id},t2.cookie)).status,403);
assert.equal((await call({action:'note',id:2,body:'内部秘密'},t1.cookie)).status,201);
assert.equal((await call({action:'reply',id:2,body:'公开回复'},t2.cookie)).status,404);
assert.equal((await call({action:'reply',id:2,body:'公开回复'},t1.cookie)).status,201);
assert.equal((await call({action:'status',id:2,status:'completed'},t1.cookie)).status,200);
const detail=await call(null,t1.cookie,'?view=detail&id=2');assert.equal(detail.data.notes[0].body,'内部秘密');
const lookup=await student('/api/receipt',{token:create.data.tracking_token},receipt);assert.equal(lookup.status,200);assert.equal(lookup.data.replies[0].body,'公开回复');assert.ok(!JSON.stringify(lookup.data).includes('内部秘密'));assert.ok(!JSON.stringify(lookup.data).includes('教师 A'));
assert.equal((await student('/api/receipt',{token:random()},receipt)).status,404);
assert.equal((await call({action:'reply',id:1,body:'旧反馈'},admin.cookie)).status,404);
assert.equal((await call({action:'set_active',id:t1.data.user.id,active:false},admin.cookie)).status,200);
assert.equal((await call(null,t1.cookie)).status,401);
assert.equal((await call({action:'logout'},admin.cookie)).status,200);assert.equal((await call(null,admin.cookie)).status,401);
console.log('PASS: Turnstile fail-closed, hostname/action, replay (mock Siteverify), migration + old feedback, student submission/receipt, authentication, origin check, access isolation, assignment, notes/replies, status, deactivation, logout');
