import {gzipSync} from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { MarkItStore } from './store';
import { dueNow } from '../src/types/coordination';
import { detect } from '../src/portal/cv';

function fixture(){
 const store=new MarkItStore();
 const admin=store.getAdminUser()!;
 const teacher=store.getUsers().find(u=>u.role==='teacher')!;
 const student=store.getUsers().find(u=>u.role==='student')!;
 const account={action:'account',id:'test-coord',password:'Sample123',name:'Staff',active:true,grants:['requests','records']};
 store.coordinate(admin,account);
 const coord=store.authenticateUser(account.id,account.password)!;
 assert.equal(coord.role,'coordinator');
 return {store,admin,student,teacher,coord,account};
}

test('grants, private records and account suspension',()=>{
 const {store,admin,teacher,student,coord,account}=fixture();
 assert.throws(()=>store.coordinate(coord,account));
 assert.equal(store.can(coord,'fees'),false);
 const form={action:'record',id:teacher.id,name:teacher.name,qualification:'MS'};
 assert.throws(()=>store.coordinate(teacher,form));
 const cv=btoa('MS Science');
 store.coordinate(teacher,{...form,cv,filename:'bio.txt'});
 const req={action:'download',id:teacher.id};
 assert.equal(store.coordinate(coord,req).cv,cv);
 const large=Buffer.from('Lecturer, Science and Maths.\n'.repeat(80000));
 store.coordinate(teacher,{...form,cv:gzipSync(large).toString('base64'),filename:'cv.txt',packed:true});
 assert.equal(store.coordinate(coord,req).cv,large.toString('base64'));
 assert.throws(()=>store.coordinate(student,req));
 const w=store.getWorkspaceForUser(coord);
 assert.ok(!JSON.stringify(w).includes(cv));
 assert.ok(!JSON.stringify(w).includes('assignedPassword'));
 assert.ok(!('leaveRequests' in w));
 store.coordinate(admin,{...account,edit:true,grants:['fees']});
 assert.equal(store.can(coord,'fees'),true);
 assert.throws(()=>store.coordinate(coord,req));
 store.coordinate(admin,{...account,edit:true,active:false});
 assert.equal(store.authenticateUser(account.id,account.password),null);
});

test('only open tickets escalate once, at 24h',()=>{
 const {store,student,coord}=fixture();
 store.coordinate(student,{action:'ask',question:'Class?'});
 store.coordinate(student,{action:'ask',question:'Course?'});
 const [open,closed]=student.tickets!;
 store.coordinate(coord,{action:'reply',id:student.id,ticket:closed.id,reply:'Done'});
 assert.equal(store.checkEscalations(open.opened+86399999).count,0);
 assert.equal(store.checkEscalations(open.opened+86400000).count,1);
 assert.equal(store.checkEscalations(open.opened+86400001).count,0);
 assert.equal(closed.escalated,undefined);
});

test('warning includes due date and bulk payment validates every item first',()=>{
 const {store,admin,student,coord}=fixture();
 student.isActive=true;
 for(const monthLabel of ['Jan','Feb'])store.launchFees({scope:'student',studentId:student.id,title:monthLabel,monthLabel,tuitionFee:300,issueDate:'2099-01-01',dueDate:'2099-01-10',actorId:admin.id});
 const items=store.getWorkspaceForUser(admin).feeChallans;
 assert.equal(items.length,2);
 assert.equal(dueNow(items,'2099-01-09'),false);
 assert.equal(dueNow(items,'2099-01-10'),true);
 assert.equal(dueNow(items,'2099-01-11'),true);
 assert.throws(()=>store.coordinate(coord,{action:'paid',items}));
 assert.throws(()=>store.coordinate(admin,{action:'paid',items:[items[0],{id:'missing'}]}));
 assert.equal(items[0].status,'Unpaid');
 store.coordinate(admin,{action:'paid',items});
 assert.equal(dueNow(store.getWorkspaceForUser(student).feeChallans,'2099-01-11'),false);
});

test('extract education and dates',()=>{
 const info=detect('DOB: 3/2/1998\nBS Chemistry\nTest University');
 assert.equal(info.dob,'1998-02-03');
 assert.equal(info.qualification,'BS Chemistry');
 assert.equal(info.history,'Test University');
});
