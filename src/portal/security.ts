type API=(p:string,o:RequestInit)=>Promise<{ok:boolean,data:any}>;
let active='',until=0;
function panel(title:string){
 const d=document.createElement('dialog');d.className='secure-dialog';
 d.innerHTML='<button class="close" aria-label="Close">×</button><small>MARKIT &nbsp; / &nbsp; ACCOUNT SECURITY</small><h2></h2><main></main><p role="status"></p>';
 d.querySelector('h2')!.textContent=title;
 d.querySelector('button')!.onclick=()=>d.close();d.onclose=()=>d.remove();
 document.body.append(d);d.showModal();return d
}
export function bindSecurity(state:any,api:API,toast:(s:string)=>void){
 const post=(p:string,b:unknown)=>api('/api/'+p,{method:'POST',body:JSON.stringify(b)});
 const resend=document.querySelector<HTMLButtonElement>('[data-action="resend-admin-otp"]');
 if(resend&&state.adminOtpChallenge){
  if(active!==state.adminOtpChallenge.schoolId){active=state.adminOtpChallenge.schoolId;until=Date.now()+60000}
  const tick=()=>{if(!resend.isConnected)return;const sec=Math.ceil((until-Date.now())/1000);resend.disabled=sec>0;resend.textContent=sec>0?'Resend in '+sec+'s':'Resend code';if(sec>0)setTimeout(tick,1000)};tick()
 }
 const token=location.hash.match(/^#markit-([a-f0-9]{64})$/)?.[1];
 function recover(){
 const d=panel(token?'Set your password':'Administrator recovery');
 const main=d.querySelector('main')!;
 main.innerHTML='<form>'+(token?'<label>New password<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="new-password" placeholder="12 or more characters"></label><label>Confirm password<input name="again" type="password" required autocomplete="new-password"></label>':'<label>Registered administrator email<input required type="email" name="email"></label>')+'<button>Continue</button></form>';
 main.querySelector('form')!.onsubmit=async ev=>{
  ev.preventDefault();const form=ev.currentTarget as HTMLFormElement,fd=new FormData(form);
  if(token&&fd.get('password')!==fd.get('again')){d.querySelector('p')!.textContent='Passwords must match.';return}
  const btn=form.querySelector('button')!;btn.disabled=true;btn.textContent='Please wait…';
  const r=await post(token?'auth/activate':'auth/recover',{token,email:fd.get('email'),password:fd.get('password')});
  btn.disabled=false;btn.textContent='Continue';
  if(!r.ok){d.querySelector('p')!.textContent=r.data?.error||'Please retry.';return}
  d.close();if(token&&!state.isAuthenticated && location.pathname!=='/login'){location.assign('/login');return}toast(token?'Password saved. Sign in to verify your email.':'If eligible, a private link will arrive by email.')
 }
 }
 if(token){history.replaceState(null,'',location.pathname+location.search);recover()}
 const trigger=document.getElementById('recover-admin');if(trigger)trigger.onclick=recover;
 if(!state.isAuthenticated||state.isDemoMode||!['admin','superadmin'].includes(state.currentUser.role))return;
 const root=state.currentUser.role==='superadmin';
 document.querySelectorAll('[data-action="logout"]').forEach(out=>{
 const open=document.createElement('button');open.type='button';open.className='secure-trigger';open.textContent='Security';out.before(open);
 open.onclick=()=>{
 const d=panel('Access & activity');const main=d.querySelector('main')!;
 let school='';let serial=0;
 const load=async(action='view')=>{
 const current=++serial;main.inert=true;d.querySelector('p')!.textContent='Please wait…';
 const r=await post('security',{action,school});
 if(current!==serial)return;main.inert=false;
 if(!r.ok){d.querySelector('p')!.textContent=r.data?.error||'Unavailable';return}
 if(action==='logout'&&!school){location.reload();return}
 d.querySelector('p')!.textContent=action==='view'?'':'Request completed.';
 main.replaceChildren();
 const add=(s:string)=>{const p=document.createElement('p');p.textContent=s;main.append(p)};
 if(root){const select=document.createElement('select');select.add(new Option('Super Admin',''));for(const item of r.data.schools)select.add(new Option(item.name,item.id));select.value=school;select.onchange=()=>{school=select.value;void load()};main.append(select)}
 add((r.data.email||'No email configured')+' · '+r.data.status+' · '+(r.data.verified?'Verified':'Awaiting verification'));
 const actions:Record<string,string>={logout:'Sign out all devices'};
 if(root&&school)Object.assign(actions,{invite:'Send activation',reset:'Password reset',suspend:'Suspend',activate:'Restore',revoke:'Revoke access'});
 for(const [key,label]of Object.entries(actions)){const button=document.createElement('button');button.textContent=label;button.onclick=()=>{if(confirm(label+' for '+r.data.email+'?'))void load(key)};main.append(button)}
 add('ACTIVE SESSIONS · '+r.data.devices.length);
 for(const item of r.data.devices)add(item.device+' · '+new Date(item.created).toLocaleString());
 add('SECURITY HISTORY');
 for(const item of r.data.history)add(new Date(item.time).toLocaleString()+' · '+item.event);
 };void load()
 }
 })
}
