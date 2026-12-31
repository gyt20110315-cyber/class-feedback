/* Sound Architecture. Local procedural animation, no microphone, network or API. */
(()=>{'use strict';
if(document.body?.dataset.echoV3!=='home')return;
const en=window.EchoLanguage?.lang==='en'||document.documentElement.lang==='en';
if(en)document.querySelectorAll('[data-echo-v3-en]').forEach(el=>{el.textContent=el.getAttribute('data-echo-v3-en')});
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
if(reduced?.matches||document.visibilityState==='hidden')return;
const key='echo-v3-intro-seen';
try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1')}catch{}
let root,canvas,skip,headline,raf,timer,renderer,finished=false;
const clamp=x=>Math.max(0,Math.min(1,x));const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const duration=1900;
function finish(immediate=false){if(finished)return;finished=true;cancelAnimationFrame(raf);clearTimeout(timer);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('keydown',onKey,true);document.removeEventListener('focusin',onFocus,true);reduced?.removeEventListener?.('change',onMotion);renderer?.dispose?.();if(root){if(immediate){root.remove()}else{root.classList.add('echo-leave');setTimeout(()=>root?.remove(),250)}}}
function onKey(e){if(e.key==='Escape'||e.key==='Tab')finish(true)}
function onFocus(e){if(!root?.contains(e.target))finish(true)}
function visibility(){if(document.visibilityState==='hidden')finish(true)}
function onMotion(e){if(e.matches)finish(true)}
function resize(){if(!canvas)return;const d=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.max(1,Math.min(1600,Math.round(innerWidth*d)));canvas.height=Math.max(1,Math.min(1000,Math.round(innerHeight*d)));renderer?.resize?.()}
function makeCanvas(){const el=document.createElement('canvas');el.setAttribute('aria-hidden','true');return el}
function scene(t,emit){const build=ease(t/.37),reform=ease((t-.50)/.33),fade=1-ease((t-.77)/.23);const phase=t*6.4;const rows=innerWidth<700?2:4,n=innerWidth<700?25:35;
 const project=(x,y,z)=>{const k=1.10/(1.40+z*.35);return [x*k,y*k-z*.105+0.18]};
 for(let d=rows-1;d>=0;d--)for(let i=0;i<n;i++){
  const u=i/(n-1),x=(u-.5)*1.80,delta=ease((t-u*.09)/.36),wave=Math.abs(Math.sin(u*10.8+phase)*Math.cos(u*3.7-phase*.38)),h=(.035+.63*wave*Math.exp(-Math.pow((u-.5)*1.7,2)))*delta*(1-d*.09);
  const z=d*.34, base=project(x,-.42,z),top=project(x+Math.sin(reform*Math.PI/2)*.02,-.42+h,z);
  const tx=(u-.5)*1.70,ty=.75-d*.022;
  const bx=base[0]*(1-reform)+tx*reform,by=base[1]*(1-reform)+ty*reform;
  const ax=top[0]*(1-reform)+(tx+.048)*reform,ay=top[1]*(1-reform)+(ty-.055)*reform,w=.026*(1-reform)+.006;
  const a=fade*(.49-d*.08)*build;
  emit([[bx-w,by],[bx+w,by],[ax+w,ay],[ax-w,ay]],a,i%7===0);
 }
 return fade;
}
function glRenderer(el){
 const gl=el.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:false,powerPreference:'low-power'});if(!gl)return null;
 const vs='attribute vec2 p;attribute vec3 tint;varying vec3 v;void main(){gl_Position=vec4(p,0.,1.);v=tint;}';
 const fs='precision mediump float;varying vec3 v;void main(){gl_FragColor=vec4(mix(vec3(.72,.62,.90),vec3(.88,.94,.59),v.y*.66),v.x);}';
 function shader(type,source){const x=gl.createShader(type);gl.shaderSource(x,source);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error('Shader compile failed');return x}
 const v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Shader link failed');gl.useProgram(p);
 const bv=shader(gl.VERTEX_SHADER,'attribute vec2 xy;varying vec2 uv;void main(){uv=xy;gl_Position=vec4(xy,0.,1.);}'),bf=shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 uv;uniform float time;void main(){vec3 base=vec3(.095,.077,.14);float halo=exp(-2.2*dot(uv-vec2(-.34,.30),uv-vec2(-.34,.30)));float lime=exp(-4.4*dot(uv-vec2(.58,-.55),uv-vec2(.58,-.55)));float floorlight=exp(-18.*abs(uv.y+.41))*(.5+.5*sin(uv.x*13.+time*7.));vec3 col=base+halo*vec3(.15,.107,.21)+lime*vec3(.095,.124,.036)+floorlight*vec3(.027,.034,.015);gl_FragColor=vec4(col,1.);}');
 const bp=gl.createProgram();gl.attachShader(bp,bv);gl.attachShader(bp,bf);gl.linkProgram(bp);if(!gl.getProgramParameter(bp,gl.LINK_STATUS))throw Error('Backdrop link failed');const bpos=gl.getAttribLocation(bp,'xy'),bt=gl.getUniformLocation(bp,'time'),bb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const pos=gl.getAttribLocation(p,'p'),tint=gl.getAttribLocation(p,'tint');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(tint);gl.vertexAttribPointer(tint,3,gl.FLOAT,false,20,8);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 const draw=(data,kind)=>{gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);gl.drawArrays(kind,0,data.length/5)};
 return {resize(){gl.viewport(0,0,el.width,el.height)},render(t){
  gl.clearColor(.129,.113,.177,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(bp);gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.enableVertexAttribArray(bpos);gl.vertexAttribPointer(bpos,2,gl.FLOAT,false,0,0);if(tint!==bpos)gl.disableVertexAttribArray(tint);if(pos!==bpos)gl.disableVertexAttribArray(pos);gl.uniform1f(bt,t);gl.drawArrays(gl.TRIANGLES,0,6);gl.useProgram(p);if(bpos!==pos&&bpos!==tint)gl.disableVertexAttribArray(bpos);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(tint);gl.vertexAttribPointer(tint,3,gl.FLOAT,false,20,8);const faces=[],edges=[];const aspect=Math.min(1,el.height/el.width*1.65);
  scene(t,(q,a,l)=>{const k=l?1:0;const pt=(arr,i,opacity)=>arr.push(q[i][0]*aspect,q[i][1],opacity,k,0);
   for(const i of [0,1,2,0,2,3])pt(faces,i,a*.16);
   for(const i of [0,1,1,2,2,3,3,0])pt(edges,i,a*.94)
  });draw(faces,gl.TRIANGLES);draw(edges,gl.LINES);},dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(p);gl.deleteShader(v);gl.deleteShader(f);gl.deleteBuffer(bb);gl.deleteProgram(bp);gl.deleteShader(bv);gl.deleteShader(bf)}};
}
function canvasRenderer(el){const c=el.getContext('2d');if(!c)return null;return{render(t){const w=el.width,h=el.height;const g=c.createRadialGradient(w*.55,h*.46,0,w*.55,h*.46,Math.max(w,h)*.8);g.addColorStop(0,'#403450');g.addColorStop(1,'#211d2d');c.fillStyle=g;c.fillRect(0,0,w,h);
 const sx=Math.min(w*.5,h*.825),sy=h*.5;
 scene(t,(q,a,l)=>{c.beginPath();q.forEach(([x,y],i)=>{const px=w/2+x*sx,py=h/2-y*sy;i?c.lineTo(px,py):c.moveTo(px,py)});c.closePath();c.fillStyle='rgba(225,217,246,'+a*.10+')';c.fill();c.strokeStyle=l?'rgba(223,236,158,'+a*.95+')':'rgba(217,204,238,'+a*.75+')';c.lineWidth=Math.max(.7,w/1000);c.stroke()});}}}
try{
 root=document.createElement('div');root.id='echo-splash';root.setAttribute('role','presentation');
 canvas=makeCanvas();try{renderer=glRenderer(canvas)}catch{renderer=null}
 if(!renderer){canvas=makeCanvas();renderer=canvasRenderer(canvas)}if(!renderer)return;
 headline=document.createElement('div');headline.className='echo-splash-title';headline.setAttribute('aria-hidden','true');headline.append('Classroom Echo');const small=document.createElement('small');small.textContent='EVERY VOICE MATTERS.';headline.append(small);
 skip=document.createElement('button');skip.type='button';skip.className='echo-skip';skip.textContent=en?'Skip intro':'跳过动画';skip.addEventListener('click',()=>finish(true));
 root.append(canvas,headline,skip);document.body.append(root);resize();
 window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',visibility);document.addEventListener('keydown',onKey,true);document.addEventListener('focusin',onFocus,true);reduced?.addEventListener?.('change',onMotion);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();finish(true)});
 const start=performance.now();timer=setTimeout(()=>finish(true),2600);
 function frame(now){if(finished)return;try{const t=clamp((now-start)/duration);renderer.render(t);headline.style.opacity=String(ease((t-.20)/.19)*(1-ease((t-.61)/.22)));root.style.opacity=String(1-ease((t-.76)/.24));if(t>=1){finish(true);return}raf=requestAnimationFrame(frame)}catch{finish(true)}}
 raf=requestAnimationFrame(frame);
}catch{finish(true)}
})();
