/* Display only: derives figures from the existing authorized admin API response. */
export function overviewValues(stats){
 const keys=['total','pending','processing','completed','today'];
 if(!stats||keys.some(k=>stats[k]==null||!Number.isSafeInteger(Number(stats[k]))||Number(stats[k])<0))return null;
 const [total,pending,processing,completed,today]=keys.map(k=>Number(stats[k]));
 if(pending+processing+completed!==total||today>total)return null;
 return {total,pending,processing,completed,today,rate:total?Math.round(completed/total*100):null};
}
export function renderOverview(stats,doc=document){
 const node=id=>doc.getElementById(id),v=overviewValues(stats);
 for(const key of ['pending','processing','completed']){
  const progress=node('echo-meter-'+key),value=node('echo-value-'+key);
  if(progress){progress.max=v?.total||1;progress.value=v?.[key]||0;}
  if(value)value.textContent=v?String(v[key]):'—';
 }
 const rate=node('echo-rate'); if(rate)rate.textContent=v?.rate==null?'—':v.rate+'%';
 const ring=node('echo-ring'); if(ring)ring.style.setProperty('--echo-rate',(v?.rate||0)+'%');
 const today=node('echo-today'); if(today)today.textContent=v?String(v.today):'—';
}
