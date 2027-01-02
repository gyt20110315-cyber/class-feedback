/* Run with Node 18+ after installing: node language-unit.cjs /path/to/class-feedback */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const project=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const dir=path.join(project,'public');
const source=fs.readFileSync(path.join(dir,'echo-language.js'),'utf8');
class Element{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.classList={add:()=>{}};this.listeners={};this.textContent='';}
 append(...els){for(const el of els){if(el.parentElement)el.parentElement.children=el.parentElement.children.filter(x=>x!==el);el.parentElement=this;this.children.push(el)}}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,v){this.listeners[k]=v}
 querySelector(q){if(q==='.echo-lang')return this.children.find(e=>e.className==='echo-lang')||this.children.flatMap(e=>e.children).find(e=>e.className==='echo-lang')||null;if(q==='a:last-child'||q==='a.quiet')return this.children.find(e=>e.tagName==='A')||null;return null}
}
function runtime(initial,mode='home'){
 const header=new Element('header'),head=new Element('head'),body=new Element('body'),link=new Element('a');header.append(link);body.append(header);
 const storage=new Map([['echo-language',initial]]);let reloads=0,confirmed=0;
 const doc={body,head,readyState:'complete',documentElement:{},title:'课堂回声',
  querySelector:q=>q==='.site-head'&&mode==='lesson'?header:q==='body > header'&&mode==='home'?header:null,
  querySelectorAll:()=>[],getElementById:()=>null,createElement:tag=>new Element(tag),
  createTreeWalker:()=>({nextNode:()=>null})};
 const window={confirm:()=>{confirmed++;return true},alert:()=>{}};
 const vmContext={document:doc,window,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},location:{reload:()=>reloads++},NodeFilter:{SHOW_TEXT:4},MutationObserver:class{observe(){}},queueMicrotask};
 vm.runInNewContext(source,vmContext);
 const control=header.querySelector('.echo-lang');
 assert.ok(control,'Language control mounted');
 return {shared:window.EchoLanguage,storage,doc,header,control,window,get reloads(){return reloads},get confirmed(){return confirmed},vmContext};
}
for(const mode of ['home','lesson']){
 const en=runtime('en',mode);
 assert.equal(en.shared.version,'2.5.1');
 assert.equal(en.doc.documentElement.lang,'en');
 assert.deepEqual(en.control.children.map(b=>b.textContent),['中文','English']);
 assert.equal(en.control.children[1].attrs['aria-pressed'],'true');
 assert.equal(en.shared.t('尝试次数过多，5 分钟后再试'),'Too many attempts. Try again in 5 minutes.');
 assert.equal(en.shared.t('人机验证未通过或已过期，请重新验证。'),'Verification failed or expired. Verify again.');
 assert.equal(en.shared.t('共 10 条 · 第 2 页'),'10 results · Page 2');
 assert.equal(en.shared.t('当前状态：待处理'),'Status: Pending');
 assert.equal(en.shared.category('课堂问题'),'Classroom questions');
 assert.equal(en.shared.t('中文自定义内容'),'中文自定义内容');
 assert.equal(en.shared.widgetLanguage,'en');
 en.control.children[1].listeners.click();assert.equal(en.reloads,0);
 en.control.children[0].listeners.click();assert.equal(en.storage.get('echo-language'),'zh');assert.equal(en.reloads,1);
 // Importing twice, or calling init again, must not create a duplicate switch.
 en.shared.init();vm.runInNewContext(source,en.vmContext);assert.equal(en.header.children.length,1);
 const zh=runtime('zh',mode);assert.equal(zh.doc.documentElement.lang,'zh-CN');assert.equal(zh.shared.widgetLanguage,'zh-cn');assert.equal(zh.shared.t('课堂问题'),'课堂问题');assert.equal(zh.control.children[0].attrs['aria-pressed'],'true');
 zh.control.children[1].listeners.click();assert.equal(zh.storage.get('echo-language'),'en');assert.equal(zh.reloads,1);
}
for(const [file,app] of [['index.html','app.js'],['admin.html','admin.js'],['receipt.html','receipt.js'],['lesson-dashboard.html','lesson-teacher.js'],['lesson-feedback.html','lesson-student.js']]){
 const html=fs.readFileSync(path.join(dir,file),'utf8');
 assert.equal((html.match(/echo-language\.js\?v=320/g)||[]).length,1);
 assert.ok(html.indexOf('echo-language.js?v=320')<html.indexOf(app));
}
const admin=fs.readFileSync(path.join(dir,'admin.js'),'utf8');
assert.ok(admin.includes('f.subject||(window.EchoLanguage?.category(f.category)??f.category)'));
assert.ok(admin.includes("el('p',f.message"));
assert.ok(admin.includes("el('p',item.body)"));
const feedback=fs.readFileSync(path.join(dir,'index.html'),'utf8');
assert.ok(feedback.includes('value="课堂问题"'));
const functions=path.join(project,'functions','api');
if(fs.existsSync(functions)){
 const en=runtime('en').shared,missing=[];
 for(const f of fs.readdirSync(functions).filter(s=>s.endsWith('.js'))){
  const body=fs.readFileSync(path.join(functions,f),'utf8');
  for(const m of body.matchAll(/fail\('([^']+)'/g))if(en.t(m[1])===m[1])missing.push(m[1]);
 }
 assert.deepEqual([...new Set(missing)],[],'Known API errors must have English translations');
}
console.log('PASS: shared language, selection and persistence, existing category values, system messages, known API errors, duplicate prevention, authored text paths (unit/DOM stub).');
