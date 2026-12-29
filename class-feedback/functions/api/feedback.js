import {random,digest,json} from '../lib/security.js';
export async function onRequestPost({request, env}) {
  if (!env.DB) return new Response('Database unavailable', {status: 503});
  if (!(request.headers.get('content-type') || '').includes('application/json')) return new Response('Invalid content type', {status: 415});
  if (Number(request.headers.get('content-length') || 0) > 10000) return new Response('Too large', {status: 413});
  try {
    const raw = await request.text();
    if (raw.length > 10000) return new Response('Too large', {status: 413});
    const data = JSON.parse(raw);
    const allowed = ['课堂问题', '作业与考试', '学习建议', '其他'];
    if (!allowed.includes(data.category) || typeof data.message !== 'string' || typeof data.subject !== 'string') return new Response('Invalid input', {status:400});
    const message = data.message.trim(), subject = data.subject.trim();
    if (message.length < 2 || message.length > 2000 || subject.length > 80) return new Response('Invalid input', {status:400});
    const tracking_token=random();
    await env.DB.prepare('INSERT INTO feedback (category, subject, message, tracking_hash) VALUES (?, ?, ?, ?)').bind(data.category, subject, message, await digest(tracking_token)).run();
    return json({ok:true,tracking_token},201);
  } catch { return new Response('Unable to submit', {status:500}); }
}
