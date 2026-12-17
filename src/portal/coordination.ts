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
 return `<form data-desk="record" class="${box}">
 <input type="hidden" name="id" value="${e(u.id)}">
 <b>Academic profile · ${e(u.className)}</b>
 ${r?'':'<p role="alert" class="text-red-600">Profile incomplete. Complete the required fields marked *.</p>'}
 ${teacher?`<label class="block">CV * · PDF, DOCX or TXT · 2 MB compressed<input type="file" name="file" class="${field}" accept=".pdf,.txt,.docx" ${r?.cvName?'':'required'}></label><p data-hint></p>
 ${r?.cvName?`<button type="button" class="${btn}" data-cv="${e(u.id)}" data-name="${e(r.cvName)}">Download ${e(r.cvName)}</button>`:''}`:''}
 <div class="grid sm:grid-cols-2 gap-3">
 ${input('Full name *','name',u.name,'required')}
 ${input('Date of birth'+(teacher?'':' *'),'dob',r?.dob,'type="date" '+(teacher?'':'required'))}
 ${input('City / village','city',r?.city)}
 ${input('Address','address',r?.address)}</div>
 ${text(teacher?'Qualifications *':'Current class / qualification *','qualification',r?.qualification||(!teacher?u.className:''),'required maxlength="1200"')}
 ${text('Previous education, institutions and years (optional for new admissions)','history',r?.history,'maxlength="2000"')}
 <button class="${btn}">Save academic profile</button></form>`;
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
     submit.disabled=true;hint.textContent='Reading CV…';
     try{
       const values=await (await import('./cv')).readCV(file);
       let found=0;
       for(const [key,value] of Object.entries(values)){
         const field=f.elements.namedItem(key) as HTMLInputElement;
         if(value && !field.value){field.value=value;found++}
       }
       hint.textContent=found?'Review the detected details before saving.':'Complete remaining details manually.';
     }catch{hint.textContent='Could not extract text. Fill in details manually.'}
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
