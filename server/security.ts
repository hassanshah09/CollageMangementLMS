import crypto from 'node:crypto';
import {argon2id} from '@noble/hashes/argon2.js';

export function strongHash(password:string,salt=crypto.randomBytes(16).toString('hex')){
 const digest=argon2id(password,Buffer.from(salt,'hex'),{t:2,m:19456,p:1,dkLen:32});
 return 'argon2id:'+salt+':'+Buffer.from(digest).toString('hex');
}
export function strongVerify(password:string,hash:string){
 if(!/^argon2id:[a-f0-9]{32}:[a-f0-9]{64}$/.test(hash))return false;
 return crypto.timingSafeEqual(Buffer.from(hash),Buffer.from(strongHash(password,hash.split(':')[1])));
}
export function cookieToken(header=''){return /(?:^|;\s*)__Host-markit=([a-f0-9]{64})(?:;|$)/.exec(header)?.[1]||''}
const random=()=>crypto.randomBytes(32).toString('hex');
const digest=(value:string)=>crypto.createHash('sha256').update(value).digest('hex');
const escapeHtml=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export type Account={school:string,email:string,user:string,name:string};
type Entry={address:string,status:'active'|'pending'|'suspended'|'revoked',verified?:boolean,after?:number,
 link?:{hash:string,expiry:number,kind:'invite'|'reset'},otp?:{id:string,hash:string,expiry:number,issued:number,tries:number,ready:boolean}};
type State={accounts:Record<string,Entry>,limits:Record<string,number[]>,audit:{school:string,time:number,event:string}[]};
export class Security {
 private data:State;
 constructor(raw:string|null,private persist:(data:string)=>void){
 this.data=raw?JSON.parse(raw):{accounts:{},limits:{},audit:[]};
 }
 save(){this.persist(JSON.stringify(this.data))}
 record(school:string,event:string){
 this.data.audit.unshift({school,time:Date.now(),event});
 this.data.audit.length=Math.min(1000,this.data.audit.length);this.save()
 }
 history(school?:string){return this.data.audit.filter(e=>!school||e.school===school).slice(0,100)}
 account(a:Account){
 const current=this.data.accounts[a.school];
 if(!current||current.address!==a.email){
   this.data.accounts[a.school]={status:current?.status==='revoked'||current?.status==='suspended'?current.status:'active',address:a.email,after:Date.now()};
   this.save()
 }
 return this.data.accounts[a.school]
 }
 allowed(id:string,created:number){
 const e=this.data.accounts[id];return !!e?.verified && e.status==='active' && created>=(e.after||0)
 }
 limit(key:string,count:number,minutes=15){
 const now=Date.now(), hash=digest(key);
 const list=(this.data.limits[hash]||[]).filter(t=>t>now-minutes*60000);
 if(list.length>=count)return false;
 this.data.limits[hash]=[...list,now];
 for(const [k,v] of Object.entries(this.data.limits))if(v.at(-1)!<now-3600000) delete this.data.limits[k];
 this.save();return true
 }
 async mail(a:Account,subject:string,body:string){
 const key=process.env.BREVO_API_KEY, from=process.env.BREVO_SENDER_EMAIL;
 let ok=false;
 try{
 if(!key||!from||!a.email)throw Error();
 const res=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json'},signal:AbortSignal.timeout(10000),
 body:JSON.stringify({sender:{name:'MarkIt Campus',email:from},to:[{email:a.email}],subject:'MarkIt • '+subject,htmlContent:'<div style="padding:28px;background:#edf3ff;font:16px/1.6 Arial;color:#142956"><div style="max-width:530px;background:white;border-radius:20px;margin:auto;padding:30px;border-top:6px solid #385ddd"><b>MARKIT CAMPUS</b><h2>'+subject+'</h2>Hello '+escapeHtml(a.name)+',<p>'+body+'</p><hr><small>Never share passwords or codes. If this was unexpected, contact your school administrator.</small></div></div>'})});
 ok=res.ok
 }catch{}
 this.record(a.school,subject+(ok?' • accepted by Brevo':' • email delivery failed'));return ok
 }
 async link(a:Account,kind:'invite'|'reset'){
 const e=this.account(a);
 if(e.status==='revoked'||e.status==='suspended'||(kind==='reset'&&e.status==='pending'))return false;
 const base=process.env.APP_URL;
 if(!base||!/^https:\/\//.test(base)||!this.limit('link'+a.school,4,60))return false;
 const secret=random();
 e.link={kind,hash:digest(secret),expiry:Date.now()+(kind==='invite'?86400000:1800000)};
 if(kind==='invite'){e.status='pending';e.verified=false;e.otp=undefined}
 this.save();
 const url=new URL(base).origin+'/#markit-'+secret;
 const sent=await this.mail(a,kind==='invite'?'Activate your administrator account':'Reset your password',
 'Portal • '+escapeHtml(a.name)+'<br>Login email • '+escapeHtml(a.email)+'<br>Account ID • '+escapeHtml(a.user)+'<p>1. <a href="'+url+'">Set a private password</a> within '+(kind==='invite'?'24 hours':'30 minutes')+'. This link works once.<br>2. Sign in with your email and password.<br>3. Enter the six-digit verification code emailed to you within five minutes. If it expires, sign in again for a new code.</p>');
 if(!sent && e.link?.hash===digest(secret)){e.link=undefined;this.save()}
 return sent
 }
 lookup(token:string,kind:'link'|'otp'){
 if(!/^[a-f0-9]{64}$/.test(token))return;
 return Object.keys(this.data.accounts).find(id=>{
 const e=this.data.accounts[id];
 if(e.status==='suspended'||e.status==='revoked')return false;
 return kind==='link'?e.link&&e.link.expiry>Date.now()&&e.link.hash===digest(token):e.otp&&e.otp.expiry>Date.now()&&e.otp.id===token
 })
 }
 consumeLink(a:Account,token:string){
 const e=this.account(a);
 if(this.lookup(token,'link')!==a.school)return false;
 e.link=undefined;e.otp=undefined;e.status='active';e.verified=false;e.after=Date.now();
 this.record(a.school,'Password set • verification pending');return true
 }
 async issue(a:Account){
 const e=this.account(a),secret=process.env.OTP_SECRET;
 if(!a.email||!secret||secret.length<32||e.status!=='active')return;
 if(e.otp && Date.now()-e.otp.issued<60000)return;
 if(!this.limit('otp'+a.school,6,60))return;
 const code=crypto.randomInt(100000,1000000).toString(),id=random();
 const otp=e.otp={id,hash:crypto.createHmac('sha256',secret).update(id+code).digest('hex'),issued:Date.now(),expiry:Date.now()+300000,tries:0,ready:false} as NonNullable<Entry['otp']>;
 this.save();
 const ok=await this.mail(a,'Verify your sign-in','Your one-time verification code is <h1 style="letter-spacing:8px;color:#3155bf">'+code+'</h1>Valid for 5 minutes. Request a new code after 60 seconds.');
 if(e.otp!==otp)return;
 if(!ok||otp.expiry<=Date.now()){e.otp=undefined;this.save();return}
 otp.ready=true;this.save();return {requiresOtp:true,challenge:id,maskedEmail:a.email.slice(0,1)+'***@'+a.email.split('@')[1],schoolName:a.name,deliveredLive:true}
 }
 verify(a:Account,id:string,code:string){
 const e=this.account(a),otp=e.otp;
 if(!otp?.ready||e.status!=='active'||this.lookup(id,'otp')!==a.school||!process.env.OTP_SECRET)return false;
 const hash=crypto.createHmac('sha256',process.env.OTP_SECRET).update(id+code).digest();
 if(!crypto.timingSafeEqual(hash,Buffer.from(otp.hash,'hex'))){
 if(++otp.tries>=5)e.otp=undefined;
 this.record(a.school,'Incorrect verification code');return false
 }
 e.otp=undefined;e.link=undefined;e.verified=true;this.record(a.school,'Email verified');return true
 }
 revoke(a:Account,status?:Entry['status']){
 const e=this.account(a);e.after=Date.now();e.link=undefined;e.otp=undefined;
 if(status){e.status=status;e.verified=false}
 this.record(a.school,status||'Signed out on all devices')
 }
}
