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
    const alert:PushAlertPayload={title:'Coordinator follow-up',body:result.count+' unresolved after 24 hours. Review Finance & Coordination.',targetRole:'admin'};
    broadcast(tenant.id,{kind:'coordination:escalated',message:'Request status updated'},alert);
    sends.push(deliverWebPushForAlert(manager,store,alert));
  }
  await Promise.allSettled(sends);
  return next;
}

export async function checkClassStartAlerts(
  manager: MarkItMultiTenantManager,
  broadcast: (id: string, event: { kind: string; message: string }, alert: PushAlertPayload) => void,
  now = Date.now()
): Promise<number> {
  let total = 0;
  const sends: Promise<unknown>[] = [];
  for (const tenant of manager.getSchools()) {
    const store = manager.getSchoolStore(tenant.id);
    if (!store) continue;
    const { alerts } = store.checkAndPrepareClassStartAlerts(now);
    for (const a of alerts) {
      total++;
      const push: PushAlertPayload = {
        title: a.title,
        body: a.body,
        tag: a.tag,
        targetUserIds: [a.teacherId],
      };
      broadcast(tenant.id, { kind: 'class:starting', message: a.title }, push);
      sends.push(deliverWebPushForAlert(manager, store, push));
    }
  }
  await Promise.allSettled(sends);
  return total;
}

export async function checkHolidayAlerts(
  manager: MarkItMultiTenantManager,
  broadcast: (id: string, event: { kind: string; message: string }, alert: PushAlertPayload) => void,
  now = Date.now()
): Promise<number> {
  let total = 0;
  const sends: Promise<unknown>[] = [];
  for (const tenant of manager.getSchools()) {
    const store = manager.getSchoolStore(tenant.id);
    if (!store) continue;
    const alerts = store.checkAndPrepareHolidayAlerts(now);
    for (const a of alerts) {
      total++;
      const push: PushAlertPayload = {
        title: a.title,
        body: a.body,
        tag: a.tag,
        targetRoles: a.targetRoles,
      };
      broadcast(tenant.id, { kind: 'holiday:notice', message: a.title }, push);
      sends.push(deliverWebPushForAlert(manager, store, push));
    }
  }
  await Promise.allSettled(sends);
  return total;
}
