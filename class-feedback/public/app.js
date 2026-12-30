const form = document.querySelector('#feedback');
const message = form.elements.message;
const status = document.querySelector('#status');
message.addEventListener('input', () => { document.querySelector('#count').textContent = `${message.value.length} / 2000`; });
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  status.textContent = '正在发送…';
  try {
    const response = await fetch('/api/feedback', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(Object.fromEntries(new FormData(form)))});
    if (!response.ok) throw new Error('提交失败，请稍后重试。');
    const data = await response.json();
        form.reset();
    if (data.tracking_token) { document.querySelector("#receiptCode").value=data.tracking_token; document.querySelector("#receipt").hidden=false; }
    document.querySelector('#count').textContent = '0 / 2000';
    status.textContent = '反馈已发送，谢谢你认真表达。';
  } catch (error) { status.textContent = error.message || '网络连接失败，请稍后重试。'; }
  finally { button.disabled = false; }
});

document.querySelector("#copyReceipt").addEventListener("click", async()=>{try{await navigator.clipboard.writeText(document.querySelector("#receiptCode").value);status.textContent="查询凭证已复制，请安全保存。"}catch{document.querySelector("#receiptCode").select();status.textContent="请手动复制查询凭证。"}});
