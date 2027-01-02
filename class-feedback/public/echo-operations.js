export function operations({L,active,onUnauthorized}){
 const $=id=>document.getElementById(id);
 let running=false,realtime=false,epoch=0,liveBusy=false,summaryBusy=false,next=null,lastSummary=0,clock=0,abort=null;
 async function get(view,signal){const r=await fetch('/api/monitor?view='+view,{cache:'no-store',credentials:'same-origin',signal});const d=await r.json();if(r.status===401||r.status===403)onUnauthorized();if(!r.ok)throw Error(d.error||'Request failed');return d}
 const date=s=>new Date(s*1000).toLocaleString(undefined,{hour12:false});
 const cell=(row,t)=>{const td=document.createElement('td');td.textContent=t??'—';row.append(td)};
 function rows(id,records,fields){const target=$(id);target.replaceChildren();for(const record of records){const row=document.createElement('tr');for(const field of fields)cell(row,typeof field==='function'?field(record):record[field]);target.append(row)}}
 function bars(id,data){const box=$(id);box.replaceChildren();if(!data?.length){box.textContent=L('暂无统计','No observations');return}const max=Math.max(1,...data.map(d=>d.count));for(const d of data){const row=document.createElement('div');row.className='ops-bar';const label=document.createElement('span');label.textContent=d.label;const p=document.createElement('progress');p.max=max;p.value=d.count;p.setAttribute('aria-label',d.label);const n=document.createElement('strong');n.textContent=d.count;row.append(label,p,n);box.append(row)}}
 const status=t=>{$('opsStatus').textContent=t};
 async function live(){if(liveBusy||!running||document.hidden||!active())return;liveBusy=true;const e=epoch;try{const d=await get('live',abort.signal);if(e===epoch&&active())$('opsOnline').textContent=d.online}catch(err){if(e===epoch&&err.name!=='AbortError')status(err.message)}finally{liveBusy=false}}
 async function summary(){if(summaryBusy||!running||document.hidden||!active())return;summaryBusy=true;const e=epoch;try{const d=await get('summary',abort.signal);if(e!==epoch||!active())return;$('opsOnline').textContent=d.online;$('opsViews').textContent=d.views;$('opsLoad').textContent=d.avg_load==null?'—':Math.round(d.avg_load);for(const [a,b] of [['Trend','trend'],['Pages','by_page'],['Devices','by_device'],['Countries','by_country'],['Browsers','by_browser']])bars('ops'+a,d[b]);lastSummary=Date.now();status(L('已更新：','Updated: ')+date(d.updated_at))}catch(err){if(e===epoch&&err.name!=='AbortError')status(err.message)}finally{summaryBusy=false}}
 async function task(fn){if(!running||!active())return;const e=epoch;try{await fn(e,abort.signal)}catch(err){if(e===epoch&&err.name!=='AbortError')status(err.message)}}
 $('opsRefresh').onclick=()=>summary();
 async function records(cursor){await task(async(e,sig)=>{const d=await get('records'+(cursor?'&before='+cursor:''),sig);if(e!==epoch||!active())return;rows('opsRows',d.records,[x=>date(x.occurred_at),'page','device','browser','country','load_ms']);next=d.next;$('opsMore').hidden=!next})}
 $('opsRecords').onclick=()=>records(null);$('opsMore').onclick=()=>{if(next)records(next)};
 $('opsAudit').onclick=()=>task(async(e,sig)=>{const d=await get('audit',sig);if(e===epoch&&active())rows('opsAuditRows',d.records,[x=>date(x.created_at),'actor','target','action'])});
 $('opsCloud').onclick=()=>task(async(e,sig)=>{const d=await get('cloudflare',sig);if(e!==epoch||!active())return;const box=$('opsCloudData');box.replaceChildren();const p=t=>{const x=document.createElement('p');x.textContent=t;box.append(x)};if(!d.configured){p(L('尚未配置 Cloudflare 只读令牌。','Cloudflare read-only token not configured.'));return}p(L('账户级统计 · UTC 今日','Account-wide · UTC today'));p(L('Workers 请求：','Workers requests: ')+(d.workers?.requests??'—')+' / 100,000');p(L('Workers 错误：','Workers errors: ')+(d.workers?.errors??'—'));p(L('D1 读取：','D1 rows read: ')+(d.d1?.rowsRead??'—')+' / 5,000,000');p(L('D1 写入：','D1 rows written: ')+(d.d1?.rowsWritten??'—')+' / 100,000');p(L('最近部署：','Recent deployments: '));if(!d.deployments?.length)p(L('无可用记录','Unavailable'));else for(const x of d.deployments)p(x.environment+' · '+x.status+' · '+x.created_on);p(L('数据可能延迟；— 表示未返回数据。','Metrics may be delayed; — means unavailable.'))});
 function tick(){if(!running||!realtime||document.hidden||!active())return;if(Date.now()-lastSummary>=300000)summary();else live()}
 function setRealtime(value){
  realtime=value;clearInterval(clock);clock=0;
  $('opsRealtime').setAttribute('aria-pressed',String(realtime));
  $('opsManualMode').hidden=realtime;$('opsLiveMode').hidden=!realtime;
  if(realtime){summary();clock=setInterval(tick,30000)}
 }
 $('opsRealtime').onclick=()=>{if(running&&active())setRealtime(!realtime)};
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&realtime)tick()});
 return {start(){if(running)return;running=true;epoch++;abort=new AbortController();lastSummary=0;setRealtime(false);status(L('手动模式，请点击手动刷新读取数据。','Manual mode. Refresh to load data.'))},stop(){running=false;epoch++;setRealtime(false);abort?.abort();lastSummary=0;for(const id of ['opsOnline','opsViews','opsLoad'])$(id).textContent='—';for(const id of ['opsTrend','opsPages','opsDevices','opsCountries','opsBrowsers','opsRows','opsAuditRows','opsCloudData','opsStatus'])$(id).replaceChildren();next=null;$('opsMore').hidden=true}};
}
