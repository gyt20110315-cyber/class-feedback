const storage='echo-language';
export const lang=(()=>{try{return localStorage.getItem(storage)==='en'?'en':'zh'}catch{return 'zh'}})();
export const L=(zh,en)=>lang==='en'?en:zh;
export const groupName=g=>L(g+' 组','Group '+g);
export function switcher(){
 document.documentElement.lang=lang==='en'?'en':'zh-CN';
 const b=document.createElement('button');b.type='button';b.className='secondary language-switch';b.textContent=L('English','简体中文');
 b.onclick=()=>{try{localStorage.setItem(storage,lang==='en'?'zh':'en')}catch{}location.reload()};
 const head=document.querySelector('.site-head');if(head)head.append(b);
 for(const e of document.querySelectorAll('[data-en]'))e.textContent=L(e.textContent,e.dataset.en);
 for(const e of document.querySelectorAll('[data-en-placeholder]'))if(lang==='en')e.placeholder=e.dataset.enPlaceholder;
 if(lang==='en'&&document.body.dataset.titleEn)document.title=document.body.dataset.titleEn;
}
const errors={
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
 '本节课评价已结束':'This lesson has closed'
};
export const errorText=s=>lang==='en'?(errors[s]||s):s;
