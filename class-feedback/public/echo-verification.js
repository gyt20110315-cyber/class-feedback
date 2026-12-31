/* V3.1.2: Official Turnstile lifecycle, independent of forms and API transport. */
(()=>{
 'use strict';
 if(window.EchoVerification)return;
 const URL='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=echoTurnstileReady';
 let loading=null, readyAPI=null, signal=null;
 // Keep the callback defined even after a late script response. Only the current
 // loader can settle; a widget is rendered by its owning controller, never here.
 window.echoTurnstileReady=()=>{if(signal)signal()};
 function load(){
  if(readyAPI===window.turnstile&&readyAPI?.render)return Promise.resolve(readyAPI);
  if(loading)return loading;
  const task=new Promise((resolve,reject)=>{
   let finished=false,script=null,timer=null;
   const finish=(error)=>{
    if(finished)return;finished=true;clearTimeout(timer);signal=null;
    if(error){script?.remove();reject(error)}
    else{readyAPI=window.turnstile;resolve(readyAPI)}
   };
   const check=()=>{if(window.turnstile?.render)finish();else finish(Error('script'))};
   timer=setTimeout(()=>finish(Error('script-timeout')),15000);
   // Existing API (e.g. after a slow prior attempt) must still signal readiness.
   if(window.turnstile?.render){
    if(typeof window.turnstile.ready==='function'){try{window.turnstile.ready(check)}catch{finish(Error('script'))}}
    else check();
    return;
   }
   signal=check;
   script=document.createElement('script');script.src=URL;script.async=true;
   script.onerror=()=>finish(Error('script'));
   document.head.append(script);
  });
  loading=task;
  task.then(()=>{if(loading===task)loading=null},()=>{if(loading===task)loading=null});
  return task;
 }
 async function fetchJSON(path,options={},timeout=12000){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),timeout);
  try{const r=await fetch(path,{...options,signal:abort.signal});const data=await r.json();if(!r.ok)throw Error('config');return data}
  finally{clearTimeout(timer)}
 }
 function create({target,onState}){
  let serial=0,widget=null,api=null,watchdog=null,current=null;
  const clear=()=>{clearTimeout(watchdog);watchdog=null};
  const emit=(state,token='',code='')=>onState(state,token,code);
  function stop(){
   ++serial;clear();
   if(widget!==null&&api){try{api.remove(widget)}catch{document.querySelector(target)?.replaceChildren()}}
   widget=null;api=null;current=null;
  }
  function fail(version,code){
   if(serial!==version)return;
   clear();emit('failed','',String(code||'challenge'));
  }
  async function start(options,pending){
   stop();current=options;
   const version=serial;emit('loading');
   try{
    const service=await (pending||load());
    if(serial!==version)return;
    if(!options.sitekey)throw Error('config');
    api=service;
    let phase='loading';
    const arm=()=>{clear();watchdog=setTimeout(()=>{phase='slow';fail(version,'challenge-timeout')},20000)};
    arm();
    widget=api.render(target,{
     ...options,'response-field':false,retry:'never','refresh-expired':'manual','refresh-timeout':'manual',
     callback:value=>{if(serial!==version)return;clear();phase='done';if(typeof value==='string'&&value)emit('verified',value);else fail(version,'empty-token')},
     'before-interactive-callback':()=>{if(serial===version){clear();phase='interactive';emit('interactive')}},
     'after-interactive-callback':()=>{if(serial===version&&phase==='interactive'){phase='loading';emit('loading');arm()}},
     'expired-callback':()=>{if(serial===version){clear();phase='expired';emit('expired')}},
     'timeout-callback':()=>{phase='failed';fail(version,'interaction-timeout')},
     'unsupported-callback':()=>{phase='failed';fail(version,'unsupported')},
     'error-callback':code=>{phase='failed';fail(version,code);return true}
    });
   }catch(e){fail(version,e.message)}
  }
  function restart(){if(current)return start(current)}
  return {start,stop,restart};
 }
 window.EchoVerification=Object.freeze({load,fetchJSON,create});
})();
