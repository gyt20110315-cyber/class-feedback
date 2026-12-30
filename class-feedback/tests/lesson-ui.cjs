// Optional real-browser smoke test. Requires Playwright and Chromium.
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(__dirname,'../public');
 const server=createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;const file=path.join(root,p.endsWith('.js')||p.endsWith('.css')?p:p+'.html');if(!fs.existsSync(file)){res.writeHead(404);return res.end()}res.setHeader('content-type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(file))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{}),args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const user={id:2,role:'teacher',display_name:'Benjamin'},course={id:1,code:'AE',title:'Advanced English',teacher_id:2,teacher_name:'Benjamin'},groups=['B','C','D'],id='a'.repeat(32);
  let lessons=[],sent=null;
  const payload={lesson:{id,group_code:'B',title:'Essay writing',created_at:'2026-12-30 04:00:00',enrollment:3,closed_at:null},total:3,points:[{position:1,body:'Thesis statement',responses:3,understood:1,partial:0,not_understood:2,respondent_percent:66.7,class_percent:66.7,needs_review:true},{position:2,body:'Evidence',responses:3,understood:2,partial:1,not_understood:0,respondent_percent:0,class_percent:0,needs_review:false}],comments:[]};
  await page.addInitScript(()=>{window.turnstile={render:(s,o)=>{queueMicrotask(()=>o.callback('mock-token'));return 'widget'},remove:()=>{},reset:()=>{}}});
  await page.route('**/api/lessons**',async route=>{
    const req=route.request(),q=new URL(req.url()).searchParams,d=req.method()==='POST'?req.postDataJSON():null;let json;
    if(d?.action==='publish'){lessons=[{...payload.lesson,total:3}];json={ok:true,lessons:[{id,group_code:'B'}]}}
    else if(d?.action==='respond'){sent=d;json={ok:true}}
    else if(q.get('view')==='teacher')json={user,course,groups:groups.map(group_code=>({group_code,enrollment:3})),teachers:[],lessons}
    else if(q.get('view')==='summary')json=payload;
    else if(q.get('view')==='current')json={lesson:q.get('group')==='B'?{...payload.lesson,points:payload.points}:null};
    else json={courses:[course],groups,sitekey:'mock-site-key'};
    await route.fulfill({json});
  });
  const base='http://127.0.0.1:'+server.address().port;
  await page.goto(base+'/lesson-dashboard');await page.getByRole('button',{name:'发布给所选小组'}).waitFor();
  await page.getByLabel('课堂主题').fill('Essay writing');await page.getByText('B 组',{exact:true}).click();
  await page.getByLabel('知识点 1').fill('Thesis statement');await page.getByLabel('知识点 2').fill('Evidence');
  await page.getByRole('button',{name:'发布给所选小组'}).click();await page.getByText('建议下节课优先复讲：明确未理解比例超过 50%。').waitFor();
  await page.goto(base+'/lesson-feedback');await page.locator('#course').selectOption('1');await page.locator('#group').selectOption('B');
  await page.locator('input[name=p1][value="0"]').check({force:true});await page.locator('input[name=p2][value="1"]').check({force:true});
  await page.getByRole('button',{name:'提交我的理解度'}).click();await page.getByText('谢谢你真实表达。').waitFor();
  assert.deepEqual(sent.ratings,[{position:1,rating:0},{position:2,rating:1}]);
  await page.setViewportSize({width:390,height:844});await page.goto(base+'/lesson-feedback');await page.locator('#course').selectOption('1');await page.locator('#group').selectOption('C');await page.getByText('这个小组目前没有待评价的课次，请等待老师发布。').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.equal(errors.length,0,errors.join('\n'));console.log('PASS: teacher publish, report, student assessment, mobile layout (mock APIs)');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
