// WebView, desktop and browser share the deployed web shell.
if(import.meta.env.PROD && location.protocol==='https:'){
 const script=document.querySelector<HTMLScriptElement>('script[type=module][src*="/assets/"]')?.src;
 let last=Date.now(),pending=false,checking=false,remind=0;
 const changed=new Set<Element>();
 for(const ev of ['keydown','pointerdown','input','change'])document.addEventListener(ev,e=>{
   last=Date.now();
   if((ev==='input'||ev==='change')&&e.target instanceof Element)changed.add(e.target)
 },{passive:true});
 function busy(){
   for(const el of changed)if(!el.isConnected)changed.delete(el);
   return changed.size>0||!!document.querySelector('dialog[open],form:focus-within,[aria-modal=true],audio:not([paused]),[data-ocr-field],#teacher-upload-course-form,#teacher-create-assignment-form,#teacher-exam-paper-form')
 }
 function notify(){
   if(document.getElementById('update-prompt')||Date.now()<remind)return;
   const bar=document.createElement('aside');bar.id='update-prompt';bar.role='status';
   bar.style.cssText='position:fixed;z-index:2147483646;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:linear-gradient(120deg,#172347,#24357b);border:1px solid #6189e9;color:white;width:min(94vw,410px);box-shadow:0 8px 44px #0e16386b;padding:16px;border-radius:18px;font:14px system-ui';
   bar.innerHTML='<b>MarkIt update ready</b><p style="margin:6px 0 12px">Save your work, then refresh. No reinstall needed.</p><button style="background:#76ebd4;color:#102542;padding:8px 14px;border-radius:10px;font-weight:bold">Refresh now</button><button style="margin-left:20px;color:white">Later</button>';
   const [update,later]=bar.querySelectorAll('button');
   update.onclick=()=>{if(!busy()||confirm('Reload now? Unsaved changes will be lost.'))location.reload()};
   later.onclick=()=>{remind=Date.now()+900000;bar.remove()};
   document.body.append(bar)
 }
 async function refresh(){
   if(document.hidden||checking||!script||Date.now()<remind)return;
   checking=true;
   try{
     if(!pending){
       const res=await fetch('/?markit-update='+Date.now(),{cache:'no-store'});
       if(!res.ok)return;
       const next=new DOMParser().parseFromString(await res.text(),'text/html').querySelector('script[type=module][src*="/assets/"]')?.getAttribute('src');
       if(!next)return;
       const url=new URL(next,location.origin);
       if(url.origin!==location.origin||url.href===script)return;
       const available=await fetch(url,{method:'HEAD',cache:'no-store'});
       pending=available.ok&&/javascript/i.test(available.headers.get('content-type')||'');
     }
     if(!pending||document.hidden)return;
     if(!busy()&&Date.now()-last>=60000)location.reload();else notify()
   }catch{/* A failed check should not interrupt an active class. */}finally{checking=false}
 }
 setTimeout(refresh,15000);setInterval(refresh,90000);document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh)
}
