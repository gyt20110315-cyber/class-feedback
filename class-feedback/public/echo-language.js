/* Classroom Echo V2.5.1 — shared UI language, no API or database changes. */
(()=>{
'use strict';
if(window.EchoLanguage?.version==='2.5.1')return;
const key='echo-language';
let lang='zh';
try{lang=localStorage.getItem(key)==='en'?'en':'zh'}catch{}
const L=(zh,en)=>lang==='en'?en:zh;
const strings=Object.assign(Object.create(null),{
 "无效操作":"Invalid action","请输入当前管理员密码":"Enter your current administrator password","确认次数过多，请 5 分钟后重试":"Too many confirmations; try again in five minutes","管理员密码错误":"Incorrect administrator password","账号不存在":"Account not found","新密码长度须为 16–128 字符":"New password must be 16\u2013128 characters","请选择不同角色":"Choose a different role","请选择不同状态":"Choose a different status","账号状态已变化，请重新登录或刷新":"Account changed; sign in again or refresh","不能停用或降级最后一个启用的管理员":"Cannot disable or demote the last active administrator","操作失败，请检查数据库迁移":"Action failed; check database migrations","账号状态已变更，请重新登录":"Account changed; sign in again","请刷新后台后通过账号管理重新验证管理员密码":"Refresh and verify administrator password in account management","无效统计事件":"Invalid analytics event","统计暂不可用":"Analytics unavailable","无效分页位置":"Invalid page cursor","监控暂不可用，请检查数据库迁移":"Monitor unavailable; check migrations","服务暂不可用":"Service unavailable",

 '收件人列表暂不可用，请刷新页面。':'Recipient list unavailable. Refresh and try again.','请选择反馈收件人。':'Choose a feedback recipient.','收件人已停用或不存在，请刷新后重新选择。':'Recipient disabled or unavailable. Refresh and choose again.','无效收件人筛选':'Invalid recipient filter','反馈不存在或为管理员专属反馈，不可转发。':'Feedback not found or administrator-only; forwarding is not allowed.',

 '无效类型':'Invalid category','无效日期范围':'Invalid date range','无效筛选':'Invalid filters','课程不存在或无权限':'Course not found or access denied','读取失败，请检查 V3.1 数据库迁移':'Read failed. Check the V3.1 migration.','无效批量选择':'Invalid batch selection','选择已变更或无权限，请刷新列表后再试':'Selection changed or access denied. Refresh and retry.','模板名称或内容无效':'Invalid template title or content','模板最多保存 50 条':'Maximum 50 templates','模板不存在或无权限':'Template not found or access denied','操作失败，请检查 V3.1 数据库迁移':'Action failed. Check the V3.1 migration.',
 '课堂回声':'Classroom Echo','◒ 课堂回声':'◒ Classroom Echo','教师入口 ↗':'Teacher sign-in ↗','让每个问题':'Every question','都被听见。':'deserves to be heard.',
 '课堂上没来得及问的问题，或者关于学习的想法，都可以写在这里。':'Share questions you could not ask in class, or ideas about your learning.',
 '评价本节课理解度 ↗':'Rate lesson understanding ↗','你的反馈将发送给老师。请避免填写不必要的个人信息。':'Your feedback goes to your teacher. Avoid unnecessary personal information.',
 '写一条反馈':'Send feedback','约需 1 分钟':'About 1 minute','你想反馈什么？':'What is your feedback about?','课堂问题':'Classroom questions','作业与考试':'Homework and exams','学习建议':'Learning suggestions','其他':'Other','课程或主题':'Course or topic','选填':'Optional','具体想说什么？':'What would you like to share?',
 '例如：物理 · 圆周运动':'Example: Physics · circular motion','描述你的问题、想法，或者希望老师如何帮助你……':'Describe your question, idea, or how your teacher could help…',
 '发送反馈':'Send feedback','请妥善保存下面的查询凭证，用它查看教师回复。任何持有凭证的人均可查询。':'Keep this receipt private. Anyone with it can view teacher replies.',
 '复制查询凭证':'Copy receipt','查询教师回复':'View teacher replies','给问题一点空间，让学习更进一步。':'Make room for questions and keep learning.',
 '输入提交反馈时取得的查询凭证。':'Enter the receipt you received when submitting feedback.','查询凭证':'Receipt','查询回复':'View replies','返回提交页':'Back to feedback',
 '教师登录':'Teacher sign-in','使用管理员分配的教师账号。':'Use the teacher account assigned by your administrator.','账号':'Username','密码':'Password','登录':'Sign in','返回学生提交页':'Back to student feedback',
 '反馈管理':'Feedback','课堂理解度':'Lesson understanding','教师账号':'Teacher accounts','退出登录':'Sign out','教师管理后台':'Teacher dashboard','刷新':'Refresh','全部反馈':'All feedback','待处理':'Pending','处理中':'In progress','已完成':'Completed','反馈列表':'Feedback list','搜索课程、类别或内容':'Search course, category or content','搜索反馈':'Search feedback','筛选状态':'Filter status','全部状态':'All statuses','搜索':'Search','反馈内容':'Feedback','负责人':'Assignee','状态':'Status','提交时间':'Submitted','上一页':'Previous','下一页':'Next',
 '创建教师账号':'Create teacher account','登录账号':'Username','教师姓名':'Teacher name','例如 teacher01':'Example: teacher01','创建账号':'Create account','请将此密码私下交给教师。关闭后无法再次查看。':'Share this password privately with the teacher. It cannot be viewed again after closing.','复制':'Copy','关闭':'Close','账号列表':'Accounts','姓名':'Name','身份':'Role','操作':'Actions','反馈详情':'Feedback details','管理员':'Administrator','教师':'Teacher','教':'T','没有符合条件的反馈':'No matching feedback','未分配':'Unassigned','详情':'Details','启用':'Enable','已停用':'Disabled','停用':'Disable','重置密码':'Reset password','更新状态':'Update status','分配':'Assign','内部备注（学生不可见）':'Internal notes (hidden from students)','学生可见回复':'Student-visible replies','暂无记录':'No entries','仅后台可见':'Visible to staff only','学生可凭查询码查看':'Students can view with their receipt','添加备注':'Add note','发送回复':'Send reply','历史反馈未生成查询凭证，暂不能发送可见回复。':'Older feedback has no receipt. A visible reply cannot be sent.',
 '正在加载人机验证…':'Loading verification…','验证通过':'Verified','验证已过期，正在重新验证。':'Verification expired. Retrying.','验证失败，请刷新页面重试。':'Verification failed. Refresh and try again.','无法加载人机验证，请检查网络并刷新页面。':'Unable to load verification. Check your connection and refresh.','正在发送…':'Submitting…','反馈已发送，谢谢你认真表达。':'Feedback sent. Thank you for sharing.','正在重新验证…':'Verifying again…','查询凭证已复制，请安全保存。':'Receipt copied. Keep it safe.','请手动复制查询凭证。':'Copy the receipt manually.','正在查询…':'Looking up replies…','暂时没有教师回复。':'No teacher replies yet.','密码已复制':'Password copied','已保存':'Saved','状态已更新':'Status updated','分配已更新':'Assignment updated','请先登录':'Please sign in first','账号或密码错误':'Incorrect username or password','登录失败':'Sign-in failed','无效请求':'Invalid request','请求来源无效':'Invalid request origin','没有权限':'Permission denied','没有该反馈权限':'You do not have access to this feedback','查询凭证无效':'Invalid receipt','反馈不存在':'Feedback not found','人机验证暂不可用':'Verification unavailable','账号已存在':'Username already exists','操作失败，请稍后重试':'Action failed. Please try again.','请求失败':'Request failed','查询失败':'Lookup failed','数据库不可用':'Database unavailable','人机验证未通过，请重新验证':'Verification failed. Please verify again.','提交失败，请稍后重试。':'Submission failed. Try again.','网络连接失败，请稍后重试。':'Connection failed. Try again.','反馈可能已提交，但未收到查询凭证。请勿立即重复发送。':'Feedback may have been submitted but no receipt was received. Do not submit again immediately.',
 '确定变更账号状态？该教师的现有登录会话将失效。':'Change account status? The teacher’s existing sessions will be invalidated.','确定重置密码？旧密码及会话将失效。':'Reset the password? The old password and sessions will be invalidated.',
 '请先登录':'Please sign in first','没有该课程权限':'You do not have access to this course','课堂理解度模块不可用，请检查数据库迁移':'Lesson module unavailable. Check the database migration.',
 '课堂分析模块不可用，请检查数据库迁移':'Analytics unavailable. Check the database migration.',
 '操作失败，请稍后重试':'Action failed. Please try again.','数据库不可用':'Database unavailable',
 '请先结束原课次，每个原课次只允许一次复讲评价':'Close the original lesson first. Only one follow-up is allowed.',
 '该小组仍有开放课次，请先结束该课次':'Close the active lesson for this group first.',
 '复讲评价已存在或该组仍有开放课次':'A follow-up already exists or this group has an active lesson.',
 '请输入 1–1000 字的公开回应':'Enter a public update of 1–1000 characters.',
 '请求来源无效':'Invalid request origin','无效请求':'Invalid request','请选择课程和小组':'Select a course and group',
 '请先由管理员绑定 AE 教师账号':'An administrator must assign the AE teacher first',
 '请选择启用的教师账号':'Select an active teacher account','各组人数须为 1–200 或留空':'Enter 1–200 for each group or leave blank',
 '请填写课题并选择小组':'Enter a lesson title and select groups','每节课需要 1–12 个知识点':'Enter 1–12 learning points',
 '知识点不能为空、重复或超过 300 字':'Learning points must be unique and 1–300 characters',
 '本节课评价已结束，请刷新后选择最新课堂':'This lesson has closed. Refresh to select the current lesson.',
 '人机验证暂不可用':'Verification unavailable','人机验证未通过，请重新验证':'Verification failed. Please try again.',
 '提交失败或验证凭证已使用，请重新验证':'Submission failed or verification was already used. Verify again.',
 '课次不存在或已结束':'Lesson not found or already closed','课次不存在':'Lesson not found','课次无效':'Invalid lesson',
 '小组无效':'Invalid group','请选择课程和小组':'Select a course and group','请逐项选择理解程度':'Rate every learning point',
 '知识点不匹配，请刷新':'Learning points have changed. Refresh the page.',
 '评价格式无效':'Invalid rating','补充问题最多 500 字':'Comments may contain up to 500 characters',
 '本节课评价已结束':'This lesson has closed',
 '教师后台':'Teacher dashboard','查询回复':'View replies','返回教师后台 ↗':'Back to dashboard ↗','普通反馈 ↗':'General feedback ↗',
 '接口返回异常，请检查 Cloudflare Access 和数据库配置':'Unexpected server response. Check Cloudflare Access and database configuration.',
 '尝试次数过多，5 分钟后再试':'Too many attempts. Try again in 5 minutes.',
 '无效编号':'Invalid ID','反馈不存在或无权限':'Feedback not found or access denied','未知视图':'Unknown view','无效状态':'Invalid status',
 '读取失败，请检查数据库迁移':'Unable to load data. Check the database migration.','账号或姓名格式错误':'Invalid username or display name',
 '教师不存在':'Teacher not found','请选择启用的教师':'Select an active teacher',
 '请输入 1–2000 字的内容':'Enter 1–2000 characters','反馈不存在、无权限或历史反馈无法查询回复':'Feedback is unavailable, access is denied, or this older feedback has no receipt',
 '未知操作':'Unknown action','操作失败，请检查数据库配置':'Action failed. Check database configuration.',
 '凭证格式错误':'Invalid receipt format','课程尚未配置':'Course is not configured','只有管理员可绑定教师':'Only administrators can assign teachers',
 '人数格式无效':'Invalid enrollment format','没有知识点':'No learning points',
 '人机验证尚未配置，请稍后再试。':'Verification is not configured. Try again later.',
 '服务暂不可用，请稍后再试。':'Service unavailable. Try again later.',
 '请求来源无效。':'Invalid request origin.','提交格式不正确。':'Invalid submission format.',
 '请正确填写反馈。':'Complete the feedback form correctly.','请检查反馈内容长度。':'Check the length of your feedback.',
 '请先完成人机验证。':'Complete verification first.','验证服务暂不可用，请稍后重试。':'Verification unavailable. Try again later.',
 '验证服务暂不可用':'Verification unavailable','人机验证未通过或已过期，请重新验证。':'Verification failed or expired. Verify again.',
 '暂时无法提交，请稍后重试。':'Unable to submit right now. Try again later.',
 'Failed to fetch':'Connection failed. Try again.','Load failed':'Connection failed. Try again.',
 '正在加载…':'Loading…','加载中…':'Loading…','请选择':'Select an option',
 '确定切换语言？未提交的内容可能会丢失。':'Switch language? Unsaved work may be lost.'

});
function t(s){
 if(typeof s!=='string'||lang!=='en')return s;
 const k=s.trim();
 if(Object.hasOwn(strings,k))return s.replace(k,strings[k]);
 let m=k.match(/^共 (\d+) 条 · 第 (\d+) 页$/);
 if(m)return m[1]+' results · Page '+m[2];
 m=k.match(/^当前状态：(.+)$/);
 if(m)return 'Status: '+t(m[1]);
 return s;
}
const category=s=>t(s);
const date=s=>{if(!s)return '—';const normalized=s.includes('T')?s:s.replace(' ','T')+'Z';const d=new Date(normalized);return Number.isNaN(d.getTime())?s:d.toLocaleString(L('zh-CN','en-GB'),{timeZone:'Asia/Shanghai',hour12:false})};
document.documentElement.lang=L('zh-CN','en');
function textNodes(el){
 const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
 while((n=walker.nextNode())){
  const p=n.parentElement;if(!p||p.closest('script,style,textarea,input,code,[data-echo-authored],[data-echo-ui],#name,#initial'))continue;
  const v=t(n.nodeValue);if(v!==n.nodeValue){
   // HTML options without value derive their submitted value from their label.
   if(p.tagName==='OPTION'&&!p.hasAttribute('value'))p.value=p.textContent;
   n.nodeValue=v;
  }
 }
}
function attrs(el){
 for(const attr of ['placeholder','aria-label','title']){
  if(!el.hasAttribute(attr))continue;
  const val=el.getAttribute(attr),v=t(val);if(v!==val)el.setAttribute(attr,v);
 }
}
function staticText(){
 if(lang!=='en')return;
 document.title=document.title.split(' · ').map(t).join(' · ');
 textNodes(document.body);
 document.querySelectorAll('[data-en]').forEach(e=>{if(e.tagName==='OPTION'&&!e.hasAttribute('value'))e.value=e.textContent;e.textContent=e.dataset.en;});
 document.querySelectorAll('[placeholder],[aria-label],[title]').forEach(attrs);
}
function lessonText(){
 if(lang==='en'){
  document.querySelectorAll('[data-en]').forEach(e=>{
   if(e.tagName==='OPTION'&&!e.hasAttribute('value'))e.value=e.textContent;
   e.textContent=e.dataset.en;
  });
  document.querySelectorAll('[data-en-placeholder]').forEach(e=>e.placeholder=e.dataset.enPlaceholder);
  if(document.body.dataset.titleEn)document.title=document.body.dataset.titleEn;
 }
}
function dirty(){
 // Only ask before a reload when an editable form contains user input.
 return [...document.querySelectorAll('#feedback input,#feedback textarea,#assessment input,#assessment textarea,#publishForm input,#publishForm textarea,#teacherForm input,#loginForm input,#receiptForm textarea,.update-form textarea,#detailContent textarea')].some(e=>{
  if(e.disabled||e.readOnly||e.closest('[hidden]')||e.type==='hidden')return false;
  if(e.type==='radio'||e.type==='checkbox')return e.checked!==e.defaultChecked;
  return e.value.trim()!==''&&e.value!==e.defaultValue;
 });
}
function setLanguage(next){
 if(next===lang)return;
 if((document.querySelector('#receipt:not([hidden]) #receiptCode')?.value||document.querySelector('#credential:not([hidden]) #password')?.textContent)&&!window.confirm(L('切换前请先保存查询凭证或初始密码。确认已经保存？','Save your receipt or initial password before switching. Have you saved it?')))return;
 if(dirty()&&!window.confirm(L('确定切换语言？未提交的内容可能会丢失。','Switch language? Unsaved work may be lost.')))return;
 try{localStorage.setItem(key,next)}catch{window.alert(L('浏览器无法保存语言偏好，请允许本站存储。','Language preference could not be saved. Allow site storage.'));return}
 location.reload();
}
function createControl(){
 const wrap=document.createElement('div');wrap.className='echo-lang';wrap.dataset.echoUi='1';wrap.setAttribute('role','group');wrap.setAttribute('aria-label',L('页面语言','Page language'));
 for(const [value,label] of [['zh','中文'],['en','English']]){
  const b=document.createElement('button');b.type='button';b.className='echo-lang-option';b.textContent=label;b.lang=value==='zh'?'zh-CN':'en';b.dataset.language=value;
  b.setAttribute('aria-pressed',String(lang===value));b.addEventListener('click',()=>setLanguage(value));wrap.append(b);
 }
 return wrap;
}
function style(){
 if(document.getElementById('echo-lang-style'))return;
 const s=document.createElement('style');s.id='echo-lang-style';s.textContent=`
 .echo-lang{display:inline-flex;align-items:center;flex:none;gap:2px;padding:3px;border:1px solid #c7dcda;border-radius:10px;background:#fff;white-space:nowrap;box-sizing:border-box}
 .echo-lang .echo-lang-option{display:inline-flex;align-items:center;justify-content:center;min-height:32px;padding:5px 10px;font:600 13px/1.3 system-ui,sans-serif;color:#45656b;background:transparent;border:0;border-radius:7px;margin:0;box-shadow:none;letter-spacing:0}
 .echo-lang .echo-lang-option[aria-pressed="true"]{background:#236d6b;color:#fff}
 .echo-lang .echo-lang-option:focus-visible{outline:2px solid #247571;outline-offset:2px}
 .echo-head-tools{display:flex;align-items:center;justify-content:flex-end;gap:12px;flex-wrap:wrap;min-width:0;margin-inline-start:auto}
 .echo-head-tools>a{font-size:13px}
 .echo-lang-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
 .echo-lang-fixed{position:fixed;right:16px;top:12px;z-index:1000}
 @media(max-width:540px){
  header.echo-language-header{height:auto;min-height:68px;flex-wrap:wrap;padding-top:12px;padding-bottom:12px;gap:10px}
  .echo-head-tools{gap:8px}.echo-lang .echo-lang-option{padding:5px 8px}
  .echo-lang-row .brand{font-size:17px}
 }
 @media(max-width:360px){.echo-head-tools{margin-inline-start:0;justify-content:flex-start}}
 `;document.head.append(s);
}
function headerControl(header,action){
 if(!header||header.querySelector('.echo-lang'))return false;
 header.classList.add('echo-language-header');
 const tools=document.createElement('div');tools.className='echo-head-tools';
 if(action&&action.parentElement===header)tools.append(action);
 tools.append(createControl());header.append(tools);return true;
}
function cardControl(card){
 if(!card||card.querySelector('.echo-lang'))return false;
 const brand=card.querySelector('.brand'),row=document.createElement('div');
 row.className='echo-lang-row';
 if(brand){brand.before(row);row.append(brand)}else card.prepend(row);
 row.append(createControl());return true;
}
function mount(){
 style();
 const lesson=document.querySelector('.site-head');
 if(lesson){headerControl(lesson,lesson.querySelector('a:last-child'));return}
 const dashboard=document.querySelector('#dashboard'),login=document.querySelector('.login-card');
 let mounted=false;
 if(dashboard){
  mounted=headerControl(dashboard.querySelector('main header'),document.getElementById('refresh'))||mounted;
  mounted=cardControl(login)||mounted;
 }else if(login)mounted=cardControl(login);
 else {const header=document.querySelector('body > header');if(header)mounted=headerControl(header,header.querySelector('a.quiet'))}
 if(!mounted&&!document.querySelector('.echo-lang')){
  const b=createControl();b.classList.add('echo-lang-fixed');document.body.append(b);
 }
}
function legacyDynamic(){
 if(lang!=='en')return;
 // Translate only known UI-owned status/control elements. No arbitrary user content,
 // lesson text, teacher names, feedback, notes, reply bodies or receipt values.
 const selectors='#verificationStatus,#status,#receiptStatus,#loginMessage,#notice,#detailMessage,#heading,#role,#pageInfo,#list .empty,#list td:nth-child(3) .tag,#list td:last-child button,#teachers td:nth-child(3),#teachers td:nth-child(4),#teachers button,#detailContent button,#detailContent h2,#detailContent .detail-actions span,#detailContent .detail-actions option[value=""],#detailContent .detail-actions option[value="pending"],#detailContent .detail-actions option[value="processing"],#detailContent .detail-actions option[value="completed"],#detailContent .thread > p.muted,#result > p';
 const update=()=>{
  document.querySelectorAll(selectors).forEach(textNodes);
  document.querySelectorAll('#detailContent textarea').forEach(attrs);
 };
 let queued=false;
 new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;update()})}).observe(document.body,{subtree:true,childList:true,characterData:true});
 update();
 const original=window.confirm;
 window.confirm=msg=>original.call(window,t(String(msg)));
}
let initialized=false;
function init(){
 if(initialized)return;initialized=true;
 if(document.querySelector('.site-head'))lessonText();
 else{staticText();legacyDynamic()}
 mount();
}
window.EchoLanguage=Object.freeze({version:'2.5.1',lang,L,t,category,date,init,widgetLanguage:L('zh-cn','en')});
if(document.body&&(document.querySelector('.site-head, #feedback, #login, #receiptForm')||document.readyState!=='loading'))init();else document.addEventListener('DOMContentLoaded',init,{once:true});
})();
