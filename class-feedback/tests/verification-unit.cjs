const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/echo-verification.js'),'utf8');
function env(){
 let i=0;const timers=new Map(),scripts=[],renders=[],removed=[],states=[];
 const window={};
 const context={window,document:{head:{append:s=>scripts.push(s)},createElement:()=>({remove(){this.removed=true}})},setTimeout:(fn,ms)=>{timers.set(++i,{fn,ms});return i},clearTimeout:id=>timers.delete(id),AbortController,fetch:async()=>({ok:true,json:async()=>({sitekey:'public'})})};
 vm.runInNewContext(source,context);
 const api={render:(target,options)=>{renders.push({target,options});return 'id'+renders.length},remove:id=>removed.push(id)};
 return {window,context,timers,scripts,renders,removed,states,api,lib:window.EchoVerification,
  trigger(ms){const item=[...timers].find(([,t])=>t.ms===ms);assert.ok(item,'timer '+ms);timers.delete(item[0]);item[1].fn()}};
}
(async()=>{
 const e=env(),a=e.lib.load(),b=e.lib.load();assert.equal(a,b);assert.equal(e.scripts.length,1);assert.match(e.scripts[0].src,/challenges\.cloudflare\.com/);
 e.window.turnstile=e.api;e.window.echoTurnstileReady();assert.equal(await a,e.api);
 const v=e.lib.create({target:'#verification',onState:(...state)=>e.states.push(state)});
 await v.start({sitekey:'key',action:'student_feedback'});assert.equal(e.renders.length,1);const old=e.renders[0].options;assert.equal(old.retry,'never');assert.equal(old['response-field'],false);
 e.trigger(20000);assert.deepEqual(e.states.at(-1),['failed','','challenge-timeout']);
 const next=v.restart();await next;assert.deepEqual(e.removed,['id1']);assert.equal(e.renders.length,2);old.callback('stale');assert.equal(e.states.at(-1)[0],'loading');
 const now=e.renders[1].options;now['before-interactive-callback']();assert.equal(e.states.at(-1)[0],'interactive');assert.equal(e.timers.size,0);
 now['after-interactive-callback']();assert.equal(e.states.at(-1)[0],'loading');now.callback('valid');assert.deepEqual(e.states.at(-1),['verified','valid','']);assert.equal(e.timers.size,0);
 now['expired-callback']();assert.equal(e.states.at(-1)[0],'expired');v.stop();now.callback('stale-again');assert.equal(e.states.at(-1)[0],'expired');
 const f=env();const first=f.lib.load();f.trigger(15000);await assert.rejects(first,/script-timeout/);assert.equal(f.scripts[0].removed,true);
 const second=f.lib.load();assert.equal(f.scripts.length,2);f.window.turnstile=f.api;f.window.echoTurnstileReady();assert.equal(await second,f.api);
 const late=env();const pending=late.lib.load();const control=late.lib.create({target:'#challenge',onState:(...s)=>late.states.push(s)});
 const start=control.start({sitekey:'key',action:'lesson_understanding'},pending);control.stop();late.window.turnstile=late.api;late.window.echoTurnstileReady();await start;assert.equal(late.renders.length,0);
 const config=await late.lib.fetchJSON('/api/feedback',{cache:'no-store'});assert.equal(config.sitekey,'public');assert.equal(late.timers.size,0);
 console.log('PASS: single script, ready, slow challenge, retry, stale callbacks, interaction, expiry, timeout/recovery, cancellation, config request');
})().catch(e=>{console.error(e);process.exitCode=1});
