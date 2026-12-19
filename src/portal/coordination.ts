import {pack} from './uploads';
import {esc as e, type PortalState} from './renderViews';
import {modules,defaults,type Grant,type Account,type AcademicRecord} from '../types/coordination';
const btn='rounded-xl px-4 py-2 bg-blue-900 text-white font-semibold cursor-pointer text-xs';
const field='w-full rounded-lg border border-slate-400/50 bg-transparent px-3 py-2 mt-1';
const box='card-surface p-4 space-y-3 text-sm break-words';
const input=(label:string,key:string,value='',attrs='')=>`<label class="block">${label}<input class="${field}" name="${key}" value="${e(value)}" ${attrs}></label>`;
const text=(label:string,key:string,value='',attrs='')=>`<label class="block">${label}<textarea class="${field}" name="${key}" ${attrs}>${e(value)}</textarea></label>`;
const section=(title:string,body:string,open=false)=>`<details class="${box}" ${open?'open':''}><summary class="cursor-pointer font-bold">${e(title)}</summary>${body}</details>`;
function account(a?:Account){
 return section(a? a.name+' · '+a.id+(a.active?'':' · Disabled'):'+ Create coordinator',`
 <form data-desk="account" class="space-y-3" data-edit="${a?'yes':''}">
 ${input('Full name','name',a?.name,'required')}
 ${input('Login ID','id',a?.id,a?'readonly':'placeholder="Leave blank to generate"')}
 ${input(a?'New password (optional)':'Initial password','password','','type="password" autocomplete="new-password" minlength="8" '+(a?'':'required'))}
 <label><input type="checkbox" name="active" ${a?.active===false?'':'checked'}> Active account</label>
 <div class="grid gap-2 sm:grid-cols-2">${Object.entries(modules).map(([k,v])=>`<label><input type="checkbox" name="grants" value="${k}" ${(a?.grants||defaults).includes(k as Grant)?'checked':''}> ${e(v)}</label>`).join('')}</div>
 <button class="${btn}">Save account</button></form>`);
}
function record(u:{id:string;name:string;role:string;className?:string},r?:AcademicRecord){
 const teacher=u.role==='teacher';
 return `<form data-desk="record" class="${box} border border-slate-200 dark:border-slate-700/80 rounded-2xl p-5 space-y-4">
 <input type="hidden" name="id" value="${e(u.id)}">
 <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700/60">
  <div>
   <h3 class="text-base font-extrabold text-[#081A42] dark:text-white">${teacher?'Teacher Academic Profile &amp; CV':'Student Academic Profile'}</h3>
   <p class="text-xs text-slate-500 dark:text-slate-400">${e(u.className||u.id)} · Simple 3-step form — upload your CV to auto-fill details.</p>
  </div>
  ${r?'<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold">Profile Saved</span>':'<span class="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 text-[11px] font-bold">Incomplete</span>'}
 </div>
 ${teacher?`<div class="rounded-xl bg-[#081A42]/5 dark:bg-[#0B1F4B]/60 border border-dashed border-[#081A42]/30 dark:border-[#D4BA6C]/40 p-4 space-y-2">
  <div class="flex flex-wrap items-center justify-between gap-2">
   <span class="text-xs font-extrabold uppercase tracking-wide text-[#081A42] dark:text-[#FFBA05]">Step 1 · Upload CV (Auto-fills form below)</span>
   <span class="text-[11px] text-slate-500 dark:text-slate-400">PDF, DOCX or TXT · up to 8 MB</span>
  </div>
  <input type="file" name="file" class="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#081A42] file:text-white file:text-xs file:font-bold hover:file:bg-[#0B1F4B] cursor-pointer" accept=".pdf,.txt,.docx" ${r?.cvName?'':'required'}>
  <div data-hint class="text-xs text-slate-500 dark:text-slate-400 min-h-[1rem]">Select a CV file to automatically fill Name, Date of Birth, City, Address, Qualification, and Education History.</div>
  ${r?.cvName?`<button type="button" class="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 bg-[#0B1F4B] text-white font-semibold cursor-pointer text-xs" data-cv="${e(u.id)}" data-name="${e(r.cvName)}">Download saved CV: ${e(r.cvName)}</button>`:''}
 </div>`:''}
 <div class="space-y-3">
  <p class="text-xs font-extrabold uppercase tracking-wide text-[#081A42] dark:text-[#FFBA05]">${teacher?'Step 2 · Personal Details':'Step 1 · Personal Details'}</p>
  <div class="grid sm:grid-cols-2 gap-3">
   <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Full Name *
    <input class="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 mt-1 text-sm focus:border-[#FFBA05] focus:outline-none" name="name" value="${e(u.name)}" placeholder="e.g. Ayesha Khan" required>
   </label>
   <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Date of Birth${teacher?'':' *'}
    <input class="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 mt-1 text-sm focus:border-[#FFBA05] focus:outline-none" name="dob" type="date" value="${e(r?.dob||'')}" ${teacher?'':'required'}>
   </label>
   <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">City / Village
    <input class="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 mt-1 text-sm focus:border-[#FFBA05] focus:outline-none" name="city" value="${e(r?.city||'')}" placeholder="e.g. Rawalpindi">
   </label>
   <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Home Address
    <input class="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 mt-1 text-sm focus:border-[#FFBA05] focus:outline-none" name="address" value="${e(r?.address||'')}" placeholder="Street, sector, area">
   </label>
  </div>
 </div>
 <div class="space-y-3">
  <p class="text-xs font-extrabold uppercase tracking-wide text-[#081A42] dark:text-[#FFBA05]">${teacher?'Step 3 · Qualifications &amp; Education':'Step 2 · Class &amp; Education'}</p>
  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">${teacher?'Qualifications *':'Current Class / Qualification *'}
   <textarea class="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 mt-1 text-sm focus:border-[#FFBA05] focus:outline-none" name="qualification" rows="2" placeholder="${teacher?'e.g. M.Sc Mathematics, B.Ed':'e.g. Class 9 Science'}" required maxlength="1200">${e(r?.qualification||(!teacher?u.className:''))}</textarea>
  </label>
  <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200">Previous Education &amp; Institutions <span class="font-normal text-slate-400">(optional)</span>
   <textarea class="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 mt-1 text-sm focus:border-[#FFBA05] focus:outline-none" name="history" rows="3" placeholder="e.g. University of Peshawar (2019–2021), APS College (2017–2019)" maxlength="2000">${e(r?.history||'')}</textarea>
  </label>
 </div>
 <div class="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
  <button class="rounded-xl px-5 py-2.5 bg-[#081A42] hover:bg-[#0B1F4B] text-white font-bold cursor-pointer text-xs">Save Academic Profile</button>
 </div></form>`;
}
function queries(s:PortalState,staff:boolean){
 return (s.desk?.tickets||[]).map(t=>section(t.userId+' · '+(t.reply?'Closed':t.escalated?'Escalated to admin':'Open')+' · '+new Date(t.opened).toLocaleString(),`<p>${e(t.question)}</p>${t.reply?`<p>${e(t.by)} · ${e(t.reply)}</p>`:staff?`<form data-desk="reply"><input type="hidden" name="id" value="${e(t.userId)}"><input type="hidden" name="ticket" value="${e(t.id)}">${text('Reply','reply','','required maxlength="1500"')}<button class="${btn}">Resolve</button></form>`:''}`,!t.reply)).join('');
}
export function myRecord(s:PortalState,profile:boolean){
 if(!s.desk||s.isDemoMode||s.currentUser.mustSetupProfile)return '';
 const r=s.desk.records?.[0]?.record;
 if(!profile)return r?'':`<button class="w-full text-left rounded-xl bg-red-100 text-red-900 p-3 font-semibold" data-nav-tab="profile">Profile incomplete · Complete your academic record ${s.currentUser.role==='teacher'?'and upload your CV':''} →</button>`;
 return record(s.currentUser,r)+section('Support requests',`<form data-desk="ask">${text('Question (use Leave Requests for leave)','question','','required maxlength="1500"')}<button class="${btn}">Send request</button></form>`+queries(s,false));
}
export function desk(s:PortalState,date:string,resets:string){
 const admin=s.currentUser.role==='admin',d=s.desk||{},can=(g:Grant)=>admin||d.grants?.includes(g);
 const pending=s.feeChallans.filter(c=>c.status==='PendingVerification');
 const results=s.examResultSubmissions.filter(r=>r.status==='pending_approval');
 const marks=results.map(r=>section((r.escalated?'Escalated · ':'')+r.className+' · '+r.subjectName+' · '+r.examTitle,
 r.rows.map(row=>`<p>${e(row.studentName)} · ${e(row.obtainedMarks)}/${e(row.maxMarks)}</p>`).join('')+`<button class="${btn}" data-approve-result="${e(r.id)}">Approve & publish</button> <button class="${btn}" data-reject-result="${e(r.id)}">Return</button>`)).join('');
 const links=([['fees','fees'],['subjects','timetable'],['announcements','announcements']] as const).filter(([,g])=>can(g)).map(([tab,g])=>`<button class="${btn}" data-nav-tab="${tab}">${e(modules[g])}</button>`).join('');
 const people=new Map(s.directory.map(u=>[u.id,u]));
 const records=(d.records||[]).map(({id,record:r})=>{const u=people.get(id);return u?`<div data-person="${e([id,u.name,u.className,u.role].join(' '))}">${section(u.name+' · '+id+' · '+u.role+(r?'':' · Incomplete'),record(u,r))}</div>`:''}).join('');
 const attendance=()=>date+section('Teachers',s.directory.filter(u=>u.role==='teacher').map(u=>`<p>${e(u.name)} · ${e(s.teacherAttendance.find(t=>t.teacherId===u.id)?.status||'Unmarked')}</p>`).join(''))+
 s.classes.map(c=>section(c.gradeLabel+' · '+c.sectionLabel,c.status!=='marked'?'Unmarked':c.students.map(u=>`<p>${e(u.name)} · ${e(({P:'Present',A:'Absent',L:'Leave'})[u.status])}</p>`).join(''))).join('');
 return `<div class="space-y-4">
 <div class="${box}"><h2 class="font-bold text-xl">Finance & Coordination</h2><div class="flex flex-wrap gap-2">${links}</div></div>
 ${admin?section('Coordinator accounts · '+d.accounts?.length,account()+(d.accounts||[]).map(account).join('')):''}
 ${section('Request inbox',`<p>Unresolved requests go to admin after 24 hours. Leave stays with admin.</p>
 ${pending.length?`<button class="${btn}" data-nav-tab="fees">Review payment proofs (${pending.length})</button>`:''}
 ${pending.filter(c=>c.escalated).map(c=>`<p>Escalated · ${e(c.challanNo)}</p>`).join('')}
 ${s.passwordResetRequests.filter(r=>r.status==='Pending'&&r.escalated).map(r=>`<p>Escalated · ${e(r.userId)}</p>`).join('')}
 ${resets}${marks}${queries(s,true)}`,true)}
 ${can('records')?section('Student & teacher records',`<input class="${field}" id="people-search" placeholder="Search by name, ID, role or class">${records}`):''}
 ${can('attendance')?section('Daily attendance',attendance()):''}
 ${admin?section('Activity log',s.auditEvents.map(a=>`<p>${e(a.dateLabel)} · ${e(a.actor)} · ${e(a.title)} · ${e(a.changeSummary)}</p>`).join('')):''}
 </div>`;
}

export function bindDesk(api:(url:string,init:RequestInit)=>Promise<any>,reload:()=>Promise<void>,toast:(v:string)=>void){
 async function send(body:object){
   const res=await api('/api/coordination',{method:'POST',body:JSON.stringify(body)});
   if(!res.ok)throw Error(res.data?.error||'Unable to save');
   return res.data;
 }
 const search=document.querySelector<HTMLInputElement>('#people-search');
 if(search)search.oninput=()=>document.querySelectorAll<HTMLElement>('[data-person]').forEach(row=>row.hidden=!row.dataset.person?.toLowerCase().includes(search.value.toLowerCase()));
 document.querySelectorAll<HTMLElement>('[data-cv]').forEach(b=>b.onclick=async()=>{
   try{
     const {cv}=await send({action:'download',id:b.dataset.cv});
     const link=document.createElement('a');
     link.href='data:application/octet-stream;base64,'+cv;
     link.download=b.dataset.name||'CV';link.click();
   }catch(err){toast(String(err))}
 });
 const paid=document.querySelector<HTMLButtonElement>('[data-pay-list]');
 if(paid)paid.onclick=async()=>{
   const items=JSON.parse(paid.dataset.payList!);
   if(!confirm('Mark all '+items.length+' filtered open challans paid for Rs. '+items.reduce((n:number,c:any)=>n+c.netAmount,0).toLocaleString()+'? Includes '+items.filter((c:any)=>c.status==='PendingVerification').length+' unverified proofs.'))return;
   paid.disabled=true;
   try{await send({action:'paid',items});await reload();toast('Challans marked paid');}catch(err){toast(String(err))}finally{paid.disabled=false}
 };
 document.querySelectorAll<HTMLFormElement>('form[data-desk]').forEach(f=>{
   const submit=f.querySelector<HTMLButtonElement>('button:not([type=button])')!;
   const picker=f.querySelector<HTMLInputElement>('input[type=file]');
   if(picker)picker.onchange=async()=>{
     const file=picker.files?.[0];if(!file)return;
     const hint=f.querySelector<HTMLElement>('[data-hint]')!;
     if(file.size>8388608){picker.value='';hint.textContent='Choose a CV up to 8 MB.';return}
     submit.disabled=true;hint.className='text-xs text-[#081A42] dark:text-[#FFBA05] font-semibold';hint.textContent='Reading CV & auto-filling details…';
     try{
       const values=await (await import('./cv')).readCV(file);
       if(values.emptyText){
         hint.className='text-xs text-amber-700 dark:text-amber-300 font-medium';
         hint.textContent='No selectable text found (this PDF may be a scanned image). Please fill in the fields manually.';
         return;
       }
       const applied:string[]=[];
       const labelMap:Record<string,string>={
         name:'Name',
         dob:'Date of Birth',
         city:'City',
         address:'Address',
         qualification:'Qualifications',
         history:'Education History',
       };
       let detectedNameToOffer='';
       for(const key of ['name','dob','city','address','qualification','history'] as const){
         const val=values[key];
         if(!val)continue;
         const el=f.elements.namedItem(key);
         if(!(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement))continue;
         if(key==='name'){
           if(!el.value.trim()){
             el.value=val;
             applied.push(labelMap[key]);
           }else if(el.value.trim().toLowerCase()!==val.trim().toLowerCase()){
             detectedNameToOffer=val;
           }
         }else{
           el.value=val;
           applied.push(labelMap[key]);
           el.classList.add('ring-2','ring-emerald-400/70');
           window.setTimeout(()=>el.classList.remove('ring-2','ring-emerald-400/70'),3200);
         }
       }
       hint.innerHTML='';
       hint.className='text-xs font-medium flex flex-wrap items-center gap-2 '+(applied.length?'text-emerald-700 dark:text-emerald-300':'text-amber-700 dark:text-amber-300');
       const msg=document.createElement('span');
       msg.textContent=applied.length
         ?`Auto-filled from CV: ${applied.join(', ')}. Please review and save.`
         :'CV read, but no matching fields were detected. Complete the details below.';
       hint.appendChild(msg);
       if(detectedNameToOffer){
         const nameBtn=document.createElement('button');
         nameBtn.type='button';
         nameBtn.className='rounded-lg px-2.5 py-1 bg-[#FFBA05] text-[#081A42] font-bold text-[11px] cursor-pointer';
         nameBtn.textContent=`Use CV Name: ${detectedNameToOffer}`;
         nameBtn.onclick=()=>{
           const nameEl=f.elements.namedItem('name');
           if(nameEl instanceof HTMLInputElement){
             nameEl.value=detectedNameToOffer;
             nameEl.classList.add('ring-2','ring-emerald-400/70');
             window.setTimeout(()=>nameEl.classList.remove('ring-2','ring-emerald-400/70'),3200);
           }
           nameBtn.remove();
         };
         hint.appendChild(nameBtn);
       }
     }catch(err){
       hint.className='text-xs text-red-600 dark:text-red-400 font-medium';
       hint.textContent=err instanceof Error&&err.message?err.message:'Could not extract text from this CV. Fill in details manually.';
     }
     finally{submit.disabled=false}
   };
   f.onsubmit=async ev=>{
     ev.preventDefault(); if(submit.disabled)return;
     const data=new FormData(f), file=picker?.files?.[0];data.delete('file');
     submit.disabled=true;
     try{
       let cv='';
       let packed=false;
       if(file){
         const blob=await pack(file);
         if(blob.size>2097152)throw Error('CV exceeds 2 MB after compression. Choose a smaller document.');
         packed=blob.type==='application/gzip';
         cv=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(blob)});
       }
       await send({...Object.fromEntries(data),action:f.dataset.desk,active:data.has('active'),grants:data.getAll('grants'),edit:!!f.dataset.edit,cv,packed,filename:file?.name});
       await reload();toast('Saved successfully');
     }catch(err){alert(String(err))}finally{submit.disabled=false}
   }
 });
}
