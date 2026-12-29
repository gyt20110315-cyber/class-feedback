async function load() {
 const status = document.querySelector('#status');
 try {
  const response = await fetch('/api/admin', {credentials:'same-origin'});
  if (!response.ok) throw new Error('无法读取反馈，请检查教师登录和后台配置。');
  const {feedback} = await response.json();
  status.textContent = feedback.length ? `共 ${feedback.length} 条反馈` : '还没有反馈。';
  for (const item of feedback) {
   const card = document.createElement('article'); card.className='item';
   const meta = document.createElement('div'); meta.className='meta'; meta.textContent = [item.category, item.subject, item.created_at].filter(Boolean).join(' · ');
   const body = document.createElement('p'); body.className='message'; body.textContent=item.message;
   card.append(meta, body); document.querySelector('#list').append(card);
  }
 } catch (error) {status.textContent=error.message; status.className='error';}
}
load();
