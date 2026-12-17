import test from 'node:test';
import assert from 'node:assert/strict';
import {MarkItMultiTenantManager} from './multiTenant';
import {handleMarkItApi} from './apiHandler';
import {strongHash,strongVerify} from './security';

test('Privileged activation and session lifecycle with local mail transport',async t=>{
 const now=Date.now();let clock=now;
 t.mock.method(Date,'now',()=>clock);
 const env={SUPER_ADMIN_ID:'root',SUPER_ADMIN_PASSWORD:'temporary-demo-secret',SUPER_ADMIN_EMAIL:'root@example.org',APP_URL:'https://example.org',BREVO_API_KEY:'mock',BREVO_SENDER_EMAIL:'send@example.org',OTP_SECRET:'x'.repeat(48)};
 const prev={...process.env};Object.assign(process.env,env);
 t.after(()=>{for(const k of Object.keys(env))if(prev[k])process.env[k]=prev[k];else delete process.env[k]});
 const messages:string[]=[];
 t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
 assert.equal(url,'https://api.brevo.com/v3/smtp/email');
 messages.push(JSON.parse(init.body as string).htmlContent);return Response.json({messageId:'sample'})
 });
 const kv=new Map<string,string>();
 const manager=new MarkItMultiTenantManager({persistence:{loadRaw:()=>null,saveRaw(){},loadKey:k=>kv.get(k)||null,saveKey:(k,v)=>kv.set(k,v)}});
 async function api(path:string,b:any,cookie=''){
 const r=await handleMarkItApi(new Request(env.APP_URL+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Authorization:'Bearer cookie',Cookie:cookie}:{})},body:JSON.stringify(b)}),{manager,broadcastWorkspaceSync(){}});
 return {s:r?.status,cookie:r?.headers.get('set-cookie')?.split(';')[0]||'',data:await r?.json() as any}
 }
 const code=()=>messages.at(-1)!.match(/>(\d{6})</)![1];
 const link=()=>messages.at(-1)!.match(/#markit-([a-f0-9]{64})/)![1];
 const login=(userId=env.SUPER_ADMIN_EMAIL,password=env.SUPER_ADMIN_PASSWORD)=>api('auth/login',{userId,password});
 const verify=(challenge:string,otp:string)=>api('auth/verify-admin-otp',{challenge,otp});
 const first=await login();assert.equal(first.s,202);assert.ok(!first.cookie);
 const old=first.data.challenge;const oldCode=code();
 assert.ok(!kv.get('privileged:v1')!.includes(oldCode));
 assert.equal((await api('auth/resend-admin-otp',{challenge:old})).s,400);
 clock+=61000;
 const again=await api('auth/resend-admin-otp',{challenge:old});assert.equal(again.s,200);
 assert.equal((await verify(old,oldCode)).s,400);
 for(let i=0;i<5;i++)assert.equal((await verify(again.data.challenge,'000000')).s,400);
 assert.equal((await verify(again.data.challenge,code())).s,400);
 const expired=await login();clock+=301000;
 assert.equal((await verify(expired.data.challenge,code())).s,400);
 const fresh=await login();const otp=code();
 const root=await verify(fresh.data.challenge,otp);assert.equal(root.s,200);assert.ok(root.cookie);assert.equal(root.data.token,'cookie');
 assert.equal((await verify(fresh.data.challenge,otp)).s,400);
 assert.equal((await login()).s,200);
 const email='head@example.org',password='long sample password';
 const created=await api('superadmin/schools',{adminEmail:email,adminId:'head',name:'Test Campus',planType:'lifetime',principalName:'Test'},root.cookie);
 assert.ok(created.data.school,JSON.stringify(created.data.error));
 const school=created.data.school.id;
 const token=link();assert.equal((await api('auth/activate',{token,password})).s,200);
 assert.equal((await api('auth/activate',{token,password})).s,400);
 const firstAdmin=await login(email,password);assert.equal(firstAdmin.s,202);
 const admin=await verify(firstAdmin.data.challenge,code());assert.equal(admin.s,200);
 assert.equal((await api('security',{school:'__superadmin__'},admin.cookie)).s,403);
 assert.equal((await api('security',{action:'suspend',school},admin.cookie)).s,403);
 assert.equal((await api('security',{action:'logout',school},root.cookie)).s,200);
 assert.equal((await api('security',{},admin.cookie)).s,401);
 assert.equal((await api('security',{action:'suspend',school},root.cookie)).s,200);
 assert.equal((await login(email,password)).s,403);
 assert.equal((await api('security',{action:'activate',school},root.cookie)).s,200);
 await api('auth/recover',{email});const reset=link();
 assert.equal((await api('auth/activate',{token:reset,password:'replacement password'})).s,200);
 assert.equal((await login(email,password)).s,401);
 assert.equal((await login(email,'replacement password')).s,202);
 const store=manager.getSchoolStore('school-oneit-5862')!;
 for(const role of ['student','teacher']){
 const member=store.getUsers().find(u=>u.role===role)!;const count=messages.length;
 member.passwordHash=strongHash(password);
 const normal=await login(member.id,password);assert.equal(normal.s,200);assert.equal(count,messages.length);
 assert.ok(strongVerify(password,member.passwordHash));
 }
 clock+=28800001;
 assert.equal((await api('security',{},root.cookie)).s,401)
});

test('Activation expires after one day and unavailable mail never authorizes a code',async t=>{
 const {Security}=await import('./security');
 let now=Date.now(),body='',saved='';
 t.mock.method(Date,'now',()=>now);
 const env={APP_URL:'https://example.org',BREVO_API_KEY:'test',BREVO_SENDER_EMAIL:'noreply@example.org',OTP_SECRET:'a'.repeat(40)};
 const old={...process.env};Object.assign(process.env,env);
 t.after(()=>{for(const k of Object.keys(env))if(old[k])process.env[k]=old[k];else delete process.env[k]});
 let ok=true;
 t.mock.method(globalThis,'fetch',async(_url:string,req:RequestInit)=>{
   body=JSON.parse(String(req.body)).htmlContent;
   return new Response(null,{status:ok?201:503})
 });
 const g=new Security(null,s=>saved=s),a={user:'test',school:'test',email:'owner@example.org',name:'Test'};
 assert.ok(await g.link(a,'invite'));
 const token=body.match(/#markit-([a-f0-9]{64})/)![1];
 assert.ok(!saved.includes(token));now+=86400001;
 assert.ok(!g.consumeLink(a,token));assert.ok(await g.link(a,'invite'));
 const fresh=body.match(/#markit-([a-f0-9]{64})/)![1];
 assert.ok(g.consumeLink(a,fresh));assert.ok(!g.consumeLink(a,fresh));
 ok=false;assert.equal(await g.issue(a),undefined);assert.equal(g.account(a).otp,undefined);
 assert.ok(!g.allowed(a.school,now));ok=true;
 const sent=await g.issue(a);assert.ok(sent);const otp=body.match(/>(\d{6})</)![1];
 const resumed=new Security(saved,s=>saved=s);
 assert.ok(resumed.verify(a,sent.challenge,otp));assert.ok(!resumed.verify(a,sent.challenge,otp));
});
