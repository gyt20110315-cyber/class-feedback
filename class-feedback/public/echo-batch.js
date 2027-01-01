/* Cross-page selection uses only the authenticated list API; no scope expansion. */
const statuses=new Set(['pending','processing','completed']);
export async function collectFeedbackSelection({count,limit,fetchPage,progress=()=>{}}){
 if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(limit)||limit<1||Math.ceil(count/limit)>10000)throw Error('selection-range');
 const selected=new Map(),total=Math.ceil(count/limit);
 for(let page=1;page<=total;page++){
  const result=await fetchPage(page);
  if(result.count!==count||result.limit!==limit||result.page!==page||!Array.isArray(result.feedback)||result.feedback.length!==Math.min(limit,count-(page-1)*limit))throw Error('selection-changed');
  for(const f of result.feedback){
   if(!Number.isSafeInteger(f.id)||f.id<1||!statuses.has(f.status)||selected.has(f.id))throw Error('selection-changed');
   selected.set(f.id,f.status);
  }
  progress(selected.size,count);
 }
 if(selected.size!==count)throw Error('selection-changed');
 return selected;
}
export async function applyStatusBatches({selection,status,post,progress=()=>{}}){
 if(!statuses.has(status))throw Error('invalid-status');
 const items=[...selection].map(([id,old])=>({id,status:old}));
 let done=0;
 for(let i=0;i<items.length;i+=20){
  const chunk=items.slice(i,i+20);
  try{
   const result=await post({action:'batch_status',items:chunk,status});
   if(result?.ok!==true||result.count!==chunk.length)throw Error('unexpected-batch-response');
  }catch(error){
   // Requests after the first failure are never sent. A lost response may
   // mean the failed chunk was committed, so do not automatically retry it.
   const knownRejected=[400,401,403,409,429].includes(error?.status);
   return {done,total:items.length,failed:chunk.length,uncertain:!knownRejected,error};
  }
  done+=chunk.length;progress(done,items.length);
 }
 return {done,total:items.length,failed:0,uncertain:false};
}
