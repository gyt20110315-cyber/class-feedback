// Show only for the course teacher or administrator, without modifying existing admin.js.
const dashboard=document.getElementById('dashboard'),link=document.getElementById('lessonNav');
let version=0;
async function update(){
 const v=++version;link.hidden=true;
 if(dashboard.hidden)return;
 try{
   const r=await fetch('/api/lessons?view=access',{credentials:'same-origin',cache:'no-store'});
   const d=await r.json();if(v===version&&!dashboard.hidden&&r.ok&&d.allowed)link.hidden=false;
 }catch{}
}
new MutationObserver(update).observe(dashboard,{attributes:true,attributeFilter:['hidden']});
update();
