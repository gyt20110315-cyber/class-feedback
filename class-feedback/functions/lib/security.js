const enc = new TextEncoder();
export const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
export const random = (n=32) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const digest = async value => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value))));
export async function passwordHash(password,salt) {
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256)));
}
export function equal(a,b) {
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 let v=0; for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i); return v===0;
}
export const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
export const fail=(message,status=400)=>json({error:message},status);
export async function readBody(request) {
 if(!(request.headers.get('content-type')||'').includes('application/json')) throw new Error('请求格式错误');
 if(Number(request.headers.get('content-length')||0)>12000)throw new Error('请求过大');
 const raw=await request.text(); if(raw.length>12000)throw new Error('请求过大');
 const data=JSON.parse(raw); if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('请求格式错误'); return data;
}
export const sameOrigin=r=>r.headers.get('origin')===new URL(r.url).origin;
export const cookie=(token,age)=>'__Host-class_session='+token+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age;
export const sessionToken=r=>(r.headers.get('cookie')||'').match(/(?:^|;\s*)__Host-class_session=([a-f0-9]{64})(?:;|$)/)?.[1];
export async function actor(request,db) {
 const token=sessionToken(request); if(!token)return null;
 return db.prepare('SELECT t.id,t.username,t.display_name,t.role FROM sessions s JOIN teachers t ON t.id=s.teacher_id WHERE s.token_hash=? AND s.expires_at>? AND t.active=1').bind(await digest(token),Math.floor(Date.now()/1000)).first();
}
export const validId=id=>Number.isSafeInteger(id)&&id>0;
