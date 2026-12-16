import {deliverWebPushForAlert,type PushAlertPayload} from './apiHandler';
import type {MarkItMultiTenantManager} from './multiTenant';

export async function escalate(manager:MarkItMultiTenantManager,
  broadcast:(id:string,event:{kind:string;message:string},alert:PushAlertPayload)=>void) {
  let next=Infinity;
  const sends:Promise<unknown>[]=[];
  for(const tenant of manager.getSchools()){
    const store=manager.getSchoolStore(tenant.id);
    if(!store) continue;
    const result=store.checkEscalations();
    next=Math.min(next,result.next);
    if(!result.count) continue;
    const alert:PushAlertPayload={title:'Coordinator follow-up',body:result.count+' unresolved after 24 hours. Review Coordinator.',targetRole:'admin'};
    broadcast(tenant.id,{kind:'coordination:escalated',message:'Request status updated'},alert);
    sends.push(deliverWebPushForAlert(manager,store,alert));
  }
  await Promise.allSettled(sends);
  return next;
}
