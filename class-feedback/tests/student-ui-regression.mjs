import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const handlers={},code={value:''},receipt={hidden:true},button={disabled:true},status={},notice={},count={},message={value:'测试反馈',addEventListener(){}};
const recipient={value:'',options:[],disabled:true,addEventListener(){},replaceChildren(...o){this.options=o;this.value=o[0].value},append(o){this.options.push(o)},get selectedOptions(){return this.options.filter(o=>o.value===this.value)}};
const form={elements:{recipient,message,category:{value:"课堂问题"},subject:{value:""}},reportValidity:()=>true,querySelector:()=>button,addEventListener:(type,fn)=>handlers[type]=fn,reset:()=>{recipient.value='';code.value='';message.value=''}};
const preview={showModal(){this.open=true},close(){this.open=false}},confirm={},edit={};
const retry={hidden:true};
const map={'#verificationRetry':retry,'#recipientStatus':{},'#v31Preview':preview,'#v31Confirm':confirm,'#v31Edit':edit,'#v31PreviewMeta':{},'#v31PreviewText':{},'#v31Hint':{},'#v31DraftNotice':{},'#feedback':form,'#status':status,'#receipt':receipt,'#receiptCode':code,'#verificationStatus':notice,'#count':count,'#copyReceipt':{addEventListener(){}}};
let verifyCallback,widgetOptions,removeCount=0,renderCount=0,getCount=0;
const context={
 document:{querySelector:key=>map[key],createElement:()=>({})},
 window:{turnstile:{ready:cb=>cb(),render:(_,o)=>{widgetOptions=o;verifyCallback=o.callback;return 'widget'+(++renderCount)},remove:()=>{removeCount++}}},
 sessionStorage:{removeItem(){}},
 FormData:class{*[Symbol.iterator](){yield ['category','课堂问题'];yield ['subject',''];yield ['message',message.value]}},
 fetch:async(path,opts)=>opts.method==='POST'
   ?(assert.equal(JSON.parse(opts.body).recipient,'2'),assert.equal(JSON.parse(opts.body).turnstile_token,'mock-token'),{ok:true,json:async()=>({tracking_token:'a'.repeat(64)})})
   :(getCount++,{ok:true,json:async()=>({sitekey:'mock-key',recipients:{teachers:[{id:2,name:'Teacher A'}],admin:true}})}),
 navigator:{clipboard:{writeText:async()=>{}}},setTimeout,clearTimeout,AbortController,console
};
vm.createContext(context);
vm.runInContext(readFileSync(new URL('../public/echo-verification.js',import.meta.url),'utf8'),context);
vm.runInContext(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),context);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(button.disabled,true);
verifyCallback('mock-token');assert.equal(button.disabled,true);recipient.value='2';verifyCallback('mock-token');assert.equal(button.disabled,false);
const stale=verifyCallback;widgetOptions['error-callback']('200500');assert.equal(retry.hidden,false);assert.equal(button.disabled,true);retry.onclick();await new Promise(resolve=>setImmediate(resolve));assert.equal(message.value,'测试反馈');assert.equal(recipient.value,'2');stale('stale-token');assert.equal(button.disabled,true);verifyCallback('mock-token');assert.equal(button.disabled,false);
await handlers.submit({preventDefault(){}});assert.equal(preview.open,true);assert.ok(map['#v31PreviewMeta'].textContent.includes('Teacher A'));assert.equal(receipt.hidden,true);await confirm.onclick();
assert.equal(code.value,'a'.repeat(64));assert.equal(receipt.hidden,false);
assert.equal(button.disabled,true);await new Promise(resolve=>setImmediate(resolve));assert.equal(removeCount,2);assert.equal(getCount,1,'Retry must not reload recipients');verifyCallback('mock-token');assert.equal(button.disabled,true);
console.log('PASS: receipt survives form reset, verification gates submit, token reset after submission (DOM simulation)');
