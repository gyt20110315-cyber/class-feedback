/* Sound Architecture. Local procedural animation, no microphone, network or API. */
(()=>{'use strict';
if(document.body?.dataset.echoV3!=='home')return;
const en=window.EchoLanguage?.lang==='en'||document.documentElement.lang==='en';
if(en)document.querySelectorAll('[data-echo-v3-en]').forEach(el=>{el.textContent=el.getAttribute('data-echo-v3-en')});
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
if(reduced?.matches||document.visibilityState==='hidden')return;
const key='echo-v301-intro-seen';
try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1')}catch{}
let root,canvas,skip,headline,raf,timer,renderer,finished=false;
const clamp=x=>Math.max(0,Math.min(1,x));const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const duration=2000;
let low=false,targets=[],lastFrame=0,slowFrames=0;
try{low=innerWidth<720||navigator.hardwareConcurrency<=4||navigator.connection?.saveData===true}catch{}
function finish(immediate=false){if(finished)return;finished=true;cancelAnimationFrame(raf);clearTimeout(timer);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('keydown',onKey,true);document.removeEventListener('focusin',onFocus,true);reduced?.removeEventListener?.('change',onMotion);renderer?.dispose?.();if(root){if(immediate){root.remove()}else{root.classList.add('echo-leave');setTimeout(()=>root?.remove(),250)}}}
function onKey(e){if(e.key==='Escape'||e.key==='Tab')finish(true)}
function onFocus(e){if(!root?.contains(e.target))finish(true)}
function visibility(){if(document.visibilityState==='hidden')finish(true)}
function onMotion(e){if(e.matches)finish(true)}
function resize(){if(!canvas)return;const d=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.max(1,Math.min(1600,Math.round(innerWidth*d)));canvas.height=Math.max(1,Math.min(1000,Math.round(innerHeight*d)));renderer?.resize?.();targets=measureTargets()}
function makeCanvas(){const el=document.createElement('canvas');el.setAttribute('aria-hidden','true');return el}
// Each fin is a prism, projected from an original 3D mesh; UI targets come from real DOM bounds.
const lerp=(a,b,t)=>a+(b-a)*t;
function measureTargets(){
 const out=[];const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
 for(const el of document.querySelectorAll('body > header,.paper,.echo-principles')){
  const b=el.getBoundingClientRect();if(b.width<4||b.height<4||b.bottom<0||b.top>h)continue;
  const x0=2*Math.max(0,b.left)/w-1,x1=2*Math.min(w,b.right)/w-1,y0=1-2*Math.max(0,b.top)/h,y1=1-2*Math.min(h,b.bottom)/h;
  if(x1>x0&&y0>y1)out.push([x0,y0,x1,y1]);
 }
 return out.length?out:[[-.9,.86,.9,.72],[-.9,.45,-.05,-.75],[.08,.45,.9,-.75]];
}
function perimeter(r,u){const [x0,y0,x1,y1]=r,dx=x1-x0,dy=y0-y1,per=2*(dx+dy);let n=((u%1+1)%1)*per;
 if(n<dx)return[x0+n,y0];n-=dx;if(n<dy)return[x1,y0-n];n-=dy;if(n<dx)return[x1-n,y1];return[x0,y1+n-dx]
}
function scene(t,emit){
 const reform=ease((t-.57)/.31),fade=1-ease((t-.87)/.13),build=ease(t/.30),rows=low?2:3,n=low?20:34;
 const yaw=lerp(-.32,.17,ease(t/.62)),pitch=lerp(.28,.12,ease(t/.65)),aspect=Math.min(1.15,innerHeight/Math.max(1,innerWidth)*1.63);
 const [cy,sy]=[Math.cos(yaw),Math.sin(yaw)],cp=Math.cos(pitch),sp=Math.sin(pitch);
 function pr(x,y,z){const xx=x*cy+z*sy,zz=z*cy-x*sy,yy=y*cp-zz*sp,depth=zz*cp+y*sp,k=2.62/(3.2+depth);return[xx*k*aspect,yy*k-.10]}
 const cells=[];
 for(let d=rows-1;d>=0;d--)for(let i=0;i<n;i++){
  const u=i/(n-1),x=(u-.5)*2.03,z=(d-(rows-1)/2)*.27,stagger=.11*(Math.abs(u-.5)*2)+d*.026;
  const grow=ease((t-stagger)/.35),pulse=Math.sin(u*12.5-t*5.9)*Math.cos(u*6.2+t*.9),wave=.18+.78*Math.abs(pulse)*Math.exp(-Math.pow((u-.5)*1.4,2));
  const yy=-.48,h=wave*grow*(1-d*.065)+.012,ww=.022,depth=.052;
  const f=pr(x-ww,yy,z-depth),g=pr(x+ww,yy,z-depth),a=pr(x-ww,yy+h,z-depth),b=pr(x+ww,yy+h,z-depth),e=pr(x-ww,yy,z+depth),ee=pr(x+ww,yy,z+depth),c=pr(x-ww,yy+h,z+depth),d2=pr(x+ww,yy+h,z+depth);
  const idx=d*n+i,r=targets[d%targets.length]||[-.9,.86,.9,.72],v=(i+.1)/n,p0=perimeter(r,v),p1=perimeter(r,v+.84/n),th=.0025+(.001*(d%2));
  const morph=[[p0[0],p0[1]-th],[p1[0],p1[1]-th],[p1[0],p1[1]+th],[p0[0],p0[1]+th]];
  const mix=q=>q.map((p,j)=>[lerp(p[0],morph[j][0],reform),lerp(p[1],morph[j][1],reform)]);
  const opacity=fade*build*(.84-d*.14),lime=idx%6===0?1:.12;
  // Painter's ordering through camera depth. Reflected ghost is below the floor.
  cells.push({z:z*cy-x*sy,faces:[[a,b,d2,c],[g,ee,d2,b],[f,g,b,a],[e,f,a,c]],opacity,lime,mix,reflection:[f,g,b,a]});
 }
 cells.sort((a,b)=>b.z-a.z);
 if(!low&&reform<.85){for(const k of cells){const q=k.reflection.map(([x,y])=>[x,-.96-y*.43]);emit(q,k.opacity*.13*(1-reform),k.lime,3)}}
 for(const k of cells)k.faces.forEach((q,f)=>emit(k.mix(q),k.opacity*(f===2?1:.68),k.lime,f));
}
function glRenderer(el){
 const gl=el.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power',preserveDrawingBuffer:false});if(!gl)return null;
 const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error('shader compilation');return sh};
 const make=(vs,fs)=>{const v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('shader link');return {p,v,f}};
 const env=`vec3 field(vec2 p,float t){
  vec3 col=vec3(.10,.079,.145);
  col+=exp(-2.5*dot(p-vec2(-.48,.42),p-vec2(-.48,.42)))*vec3(.18,.13,.25);
  col+=exp(-4.0*dot(p-vec2(.62,-.45),p-vec2(.62,-.45)))*vec3(.12,.15,.044);
  float caustic=exp(-15.*abs(p.y+.58))*(.5+.5*cos(p.x*19.+sin(p.x*10.+t*5.)*2.5));
  return col+vec3(.055,.075,.024)*caustic;
 }`;
 const bg=make('attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}',`precision mediump float;varying vec2 v;uniform float t;${env} void main(){gl_FragColor=vec4(field(v,t),1.);}`);
 const glass=make('attribute vec2 p;attribute vec2 uv;attribute vec3 mat;varying vec2 v;varying vec2 U;varying vec3 M;void main(){v=p;U=uv;M=mat;gl_Position=vec4(p,0.,1.);}',`precision mediump float;varying vec2 v;varying vec2 U;varying vec3 M;uniform float t;${env}
 void main(){
  vec3 n=normalize(vec3(.38+M.z*.10,.28+(U.y-.5)*.24,1.));
  vec3 I=normalize(vec3(v*.66,-1.));vec3 ray=refract(I,n,1./1.49);
  vec2 bend=ray.xy*.18+vec2(sin(U.y*3.1416)*.019,cos(U.x*3.1416)*.014);
  vec3 transmitted=field(v+bend,t);
  float rim=min(min(U.x,1.-U.x),min(U.y,1.-U.y));
  float edge=1.-smoothstep(.012,.13,rim);
  float shine=exp(-80.*pow(U.x-.16-.08*sin(t*6.+U.y*2.),2.));
  float fresnel=.045+.78*pow(1.-clamp(abs(dot(-I,n)),0.,1.),3.);
  vec3 reflection=mix(vec3(.84,.76,.98),vec3(.88,.95,.61),M.y);
  vec3 col=mix(transmitted,reflection,clamp(edge*.74+shine*.16+fresnel,0.,1.));
  float a=clamp((.035+edge*.79+shine*.12+fresnel*.25)*M.x,0.,.85);
  gl_FragColor=vec4(col,a);
 }`);
 const bb=gl.createBuffer(),gb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const bp=gl.getAttribLocation(bg.p,'p'),bt=gl.getUniformLocation(bg.p,'t'),gp=gl.getAttribLocation(glass.p,'p'),gu=gl.getAttribLocation(glass.p,'uv'),gm=gl.getAttribLocation(glass.p,'mat'),gt=gl.getUniformLocation(glass.p,'t');
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 function attrs(ids){for(const i of new Set([bp,gp,gu,gm]))if(i>=0){if(ids.includes(i))gl.enableVertexAttribArray(i);else gl.disableVertexAttribArray(i)}}
 return {resize(){gl.viewport(0,0,el.width,el.height)},render(t){
  gl.clearColor(.10,.079,.145,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(bg.p);gl.bindBuffer(gl.ARRAY_BUFFER,bb);attrs([bp]);gl.vertexAttribPointer(bp,2,gl.FLOAT,false,0,0);gl.uniform1f(bt,t);gl.drawArrays(gl.TRIANGLES,0,6);
  const arr=[],uv=[[0,0],[1,0],[1,1],[0,1]];
  scene(t,(q,a,l,f)=>{for(const i of [0,1,2,0,2,3])arr.push(q[i][0],q[i][1],uv[i][0],uv[i][1],a,l,f)});
  gl.useProgram(glass.p);gl.bindBuffer(gl.ARRAY_BUFFER,gb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.DYNAMIC_DRAW);attrs([gp,gu,gm]);gl.vertexAttribPointer(gp,2,gl.FLOAT,false,28,0);gl.vertexAttribPointer(gu,2,gl.FLOAT,false,28,8);gl.vertexAttribPointer(gm,3,gl.FLOAT,false,28,16);gl.uniform1f(gt,t);gl.drawArrays(gl.TRIANGLES,0,arr.length/7);
 },dispose(){gl.deleteBuffer(bb);gl.deleteBuffer(gb);for(const p of [bg,glass]){gl.deleteProgram(p.p);gl.deleteShader(p.v);gl.deleteShader(p.f)}}};
}
function canvasRenderer(el){const c=el.getContext('2d');if(!c)return null;
 return {render(t){let w=el.width,h=el.height;const g=c.createRadialGradient(w*.4,h*.4,0,w*.5,h*.5,Math.max(w,h)*.78);g.addColorStop(0,'#403450');g.addColorStop(1,'#211d2d');c.fillStyle=g;c.fillRect(0,0,w,h);
 scene(t,(q,a,l,f)=>{c.beginPath();q.forEach(([x,y],i)=>{const xx=(x+1)*w*.5,yy=(1-y)*h*.5;i?c.lineTo(xx,yy):c.moveTo(xx,yy)});c.closePath();c.fillStyle='rgba(223,217,245,'+a*.045+')';c.fill();c.strokeStyle=l>.5?'rgba(223,236,158,'+a*.78+')':'rgba(217,204,238,'+a*.66+')';c.lineWidth=Math.max(.7,w/1200);c.stroke()})}};
}

try{
 root=document.createElement('div');root.id='echo-splash';root.setAttribute('role','presentation');
 canvas=makeCanvas();try{renderer=glRenderer(canvas)}catch{renderer=null}
 if(!renderer){canvas=makeCanvas();renderer=canvasRenderer(canvas)}if(!renderer)return;
 headline=document.createElement('div');headline.className='echo-splash-title';headline.setAttribute('aria-hidden','true');headline.append('Classroom Echo');const small=document.createElement('small');small.textContent='EVERY VOICE MATTERS.';headline.append(small);
 skip=document.createElement('button');skip.type='button';skip.className='echo-skip';skip.textContent=en?'Skip intro':'跳过动画';skip.addEventListener('click',()=>finish(true));
 const mark=document.createElement('span');mark.className='echo-splash-mark';headline.prepend(mark);
 root.append(canvas,headline,skip);document.body.append(root);resize();
 window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',visibility);document.addEventListener('keydown',onKey,true);document.addEventListener('focusin',onFocus,true);reduced?.addEventListener?.('change',onMotion);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();finish(true)});
 const start=performance.now();timer=setTimeout(()=>finish(true),2600);
 function frame(now){if(finished)return;try{const t=clamp((now-start)/duration);if(lastFrame&&now-lastFrame>39){if(++slowFrames>=3)low=true}else slowFrames=Math.max(0,slowFrames-1);lastFrame=now;renderer.render(t);headline.style.opacity=String(ease((t-.16)/.19)*(1-ease((t-.55)/.22)));root.style.opacity=String(1-ease((t-.82)/.18));if(t>=1){finish(true);return}raf=requestAnimationFrame(frame)}catch{finish(true)}}
 raf=requestAnimationFrame(frame);
}catch{finish(true)}
})();
