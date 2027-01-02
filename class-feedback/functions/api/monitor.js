import {actor,digest,readBody,sameOrigin,json,fail} from '../lib/security.js';
const pages=new Set(['home','lesson-feedback','receipt']);
const days=30*86400, active=120;
const nowSec=()=>Math.floor(Date.now()/1000);
const ident=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
function dimensions(request){
 const ua=request.headers.get('user-agent')||'';
 return {device:/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)?'tablet':/Mobile|Android|iPhone/i.test(ua)?'mobile':'desktop/other',
 browser:/Edg\//i.test(ua)?'Edge':/Firefox|FxiOS/i.test(ua)?'Firefox':/Chrome|CriOS/i.test(ua)?'Chrome':/Safari/i.test(ua)?'Safari':'Other',
 country:/^[A-Z]{2}$/.test(request.cf?.country||'')?request.cf.country:'XX'};
}
// Opt-in, no cookies, no feedback ID, no query string, no IP or raw UA retained.
export async function onRequestPost({request,env}){
 if(!env.DB)return fail('服务暂不可用',503);
 if(!sameOrigin(request))return fail('请求来源无效',403);
 let d;try{d=await readBody(request)}catch{return fail('无效请求')}
 if(!ident(d.session)||!['visit','heartbeat'].includes(d.type)||!pages.has(d.page))return fail('无效统计事件');
 if(d.type==='visit'&&!ident(d.event))return fail('无效统计事件');
 try{
 const db=env.DB,now=nowSec(),sh=await digest(d.session);
 const presence=db.prepare('INSERT INTO echo_presence(session_hash,last_seen) VALUES(?,?) ON CONFLICT(session_hash) DO UPDATE SET last_seen=excluded.last_seen WHERE echo_presence.last_seen<=?').bind(sh,now,now-45);
 if(d.type==='heartbeat'){await presence.run();return json({ok:true})}
 const {device,browser,country}=dimensions(request);
 const ms=Number.isInteger(d.load_ms)&&d.load_ms>=0&&d.load_ms<=120000?d.load_ms:null;
 // A visit identifier is independently generated; access records cannot be joined to presence.
 await db.batch([presence,db.prepare('INSERT OR IGNORE INTO echo_visits(event_hash,occurred_at,page,device,browser,country,load_ms) VALUES(?,?,?,?,?,?,?)').bind(await digest(d.event),now,d.page,device,browser,country,ms)]);
 return json({ok:true});
 }catch{return fail('统计暂不可用',503)}
}
const query=(db,sql,...args)=>db.prepare(sql).bind(...args);
const sumQuery=(node,fields,dateOnly)=>'query($accountTag: String!, $since: '+(dateOnly?'Date':'Time')+'!, $until: '+(dateOnly?'Date':'Time')+'!) { viewer { accounts(filter:{accountTag:$accountTag}) { '+node+'(limit:1,filter:{'+(dateOnly?'date':'datetime')+'_geq:$since,'+(dateOnly?'date':'datetime')+'_leq:$until}) { sum { '+fields+' } } } } }';
async function cloudflare(env,now){
 const account=env.ECHO_CF_ACCOUNT_ID,project=env.ECHO_CF_PROJECT,token=env.ECHO_CF_TOKEN;
 if(!/^[a-f0-9]{32}$/i.test(account||'')||!token)return {configured:false};
 const start=new Date(now*1000);start.setUTCHours(0,0,0,0);
 const variables={accountTag:account,since:start.toISOString(),until:new Date(now*1000).toISOString()};
 async function analytics(node,fields){
  const dateOnly=node==='d1AnalyticsAdaptiveGroups';
  const vars=dateOnly?{accountTag:account,since:variables.since.slice(0,10),until:variables.until.slice(0,10)}:variables;
  const r=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({query:sumQuery(node,fields,dateOnly),variables:vars}),signal:AbortSignal.timeout(7000)});
  const d=await r.json();if(!r.ok||d.errors?.length)throw Error('Dataset unavailable');
  const a=d.data?.viewer?.accounts?.[0]?.[node];if(!Array.isArray(a))throw Error('Dataset unavailable');
  return a[0]?.sum??null;
 }
 async function deployments(){
  if(!/^[a-z0-9][a-z0-9-]*$/.test(project||''))return null;
  const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/pages/projects/'+project+'/deployments?per_page=5',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(7000)});
  const d=await r.json();if(!r.ok||!d.success||!Array.isArray(d.result))throw Error('Deployments unavailable');
  return d.result.map(x=>({id:String(x.id||'').slice(0,64),environment:String(x.environment||''),created_on:String(x.created_on||''),status:String(x.latest_stage?.status||'unknown')}));
 }
 const settled=await Promise.allSettled([analytics('workersInvocationsAdaptive','requests errors'),analytics('d1AnalyticsAdaptiveGroups','rowsRead rowsWritten'),deployments()]);
 const result={configured:true,updated_at:now,scope:'account',time_range:'UTC day'};
 for(const [i,k] of ['workers','d1','deployments'].entries())result[k]=settled[i].status==='fulfilled'?settled[i].value:null;
 return result;
}
export async function onRequestGet({request,env}){
 if(!env.DB)return fail('数据库不可用',503);
 const db=env.DB,now=nowSec();
 try{
 const u=await actor(request,db);if(!u)return fail('请先登录',401);if(u.role!=='admin')return fail('没有权限',403);
 const view=new URL(request.url).searchParams.get('view')||'summary';
 if(view==='live'){const r=await query(db,'SELECT COUNT(*) AS online FROM echo_presence WHERE last_seen>=?',now-active).first();return json({online:r.online,updated_at:now})}
 if(view==='records'){
  const cursor=Number(new URL(request.url).searchParams.get('before')||Number.MAX_SAFE_INTEGER);
  if(!Number.isSafeInteger(cursor)||cursor<1)return fail('无效分页位置');
  const {results}=await query(db,'SELECT id,occurred_at,page,device,browser,country,load_ms FROM echo_visits WHERE occurred_at>=? AND id<? ORDER BY id DESC LIMIT 51',now-days,cursor).all();
  return json({records:results.slice(0,50),next:results.length>50?results[49].id:null});
 }
 if(view==='audit'){
  const {results}=await query(db,'SELECT a.created_at,a.action,t.display_name AS actor,x.display_name AS target FROM echo_account_audit a JOIN teachers t ON t.id=a.actor_id JOIN teachers x ON x.id=a.target_id ORDER BY a.id DESC LIMIT 50').all();return json({records:results});
 }
 if(view==='cloudflare'){
  const old=await query(db,'SELECT updated_at,payload FROM echo_monitor_cache WHERE key=?','cf').first();
  if(old&&old.updated_at>now-300)return json(JSON.parse(old.payload));
  const data=await cloudflare(env,now);
  await query(db,'INSERT INTO echo_monitor_cache VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET updated_at=excluded.updated_at,payload=excluded.payload','cf',now,JSON.stringify(data)).run();
  return json(data);
 }
 if(view!=='summary')return fail('未知视图');
 const start=now-now%86400;
 const [presence,totals,byPage,byDevice,byCountry,byBrowser,trend]=await db.batch([
  query(db,'SELECT COUNT(*) AS online FROM echo_presence WHERE last_seen>=?',now-active),
  query(db,'SELECT COUNT(*) AS views,AVG(load_ms) AS avg_load FROM echo_visits WHERE occurred_at>=?',start),
  query(db,'SELECT page AS label,COUNT(*) AS count FROM echo_visits WHERE occurred_at>=? GROUP BY page ORDER BY count DESC',start),
  query(db,'SELECT device AS label,COUNT(*) AS count FROM echo_visits WHERE occurred_at>=? GROUP BY device ORDER BY count DESC',start),
  query(db,'SELECT country AS label,COUNT(*) AS count FROM echo_visits WHERE occurred_at>=? GROUP BY country ORDER BY count DESC LIMIT 10',start),
  query(db,'SELECT browser AS label,COUNT(*) AS count FROM echo_visits WHERE occurred_at>=? GROUP BY browser ORDER BY count DESC',start),
  query(db,"SELECT date(occurred_at,'unixepoch') AS label,COUNT(*) AS count FROM echo_visits WHERE occurred_at>=? GROUP BY label ORDER BY label",start-6*86400)
 ]);
 // Bounded retention cleanup. At most once per UTC day when admin opens monitor.
 const mark=await query(db,"INSERT INTO echo_monitor_cache(key,updated_at,payload) VALUES('cleanup',?,'{}') ON CONFLICT(key) DO UPDATE SET updated_at=excluded.updated_at WHERE echo_monitor_cache.updated_at<?",now,start).run();
 if(mark.meta.changes)await db.batch([query(db,'DELETE FROM echo_presence WHERE last_seen<?',now-86400),query(db,'DELETE FROM echo_visits WHERE occurred_at<?',now-days)]);
 return json({online:presence.results[0].online,views:totals.results[0].views,avg_load:totals.results[0].avg_load,by_page:byPage.results,by_device:byDevice.results,by_country:byCountry.results,by_browser:byBrowser.results,trend:trend.results,updated_at:now,day:'UTC'});
 }catch{return fail('监控暂不可用，请检查数据库迁移',503)}
}
