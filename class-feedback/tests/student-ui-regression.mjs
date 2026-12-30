import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const handlers={},code={value:''},receipt={hidden:true},button={disabled:true},status={},notice={},count={},message={value:'测试反馈',addEventListener(){}};
const form={elements:{message},querySelector:()=>button,addEventListener:(type,fn)=>handlers[type]=fn,reset:()=>{code.value='';message.value=''}};
const map={'#feedback':form,'#status':status,'#receipt':receipt,'#receiptCode':code,'#verificationStatus':notice,'#count':count,'#copyReceipt':{addEventListener(){}}};
let verifyCallback,resetCount=0;
const context={
 document:{querySelector:key=>map[key]},
 window:{turnstile:{ready:cb=>cb(),render:(_,o)=>{verifyCallback=o.callback;return 'widget'},reset:()=>{resetCount++}}},
 FormData:class{*[Symbol.iterator](){yield ['category','课堂问题'];yield ['subject',''];yield ['message',message.value]}},
 fetch:async(path,opts)=>opts.method==='POST'
   ?(assert.equal(JSON.parse(opts.body).turnstile_token,'mock-token'),{ok:true,json:async()=>({tracking_token:'a'.repeat(64)})})
   :{ok:true,json:async()=>({sitekey:'mock-key'})},
 navigator:{clipboard:{writeText:async()=>{}}}
};
vm.runInNewContext(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),context);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(button.disabled,true);
verifyCallback('mock-token');assert.equal(button.disabled,false);
await handlers.submit({preventDefault(){}});
assert.equal(code.value,'a'.repeat(64));assert.equal(receipt.hidden,false);
assert.equal(button.disabled,true);assert.equal(resetCount,1);
console.log('PASS: receipt survives form reset, verification gates submit, token reset after submission (DOM simulation)');
