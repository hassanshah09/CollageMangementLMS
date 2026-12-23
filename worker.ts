import {escalate, checkClassStartAlerts, checkHolidayAlerts} from './server/escalations';
import {
  buildCorsHeaders,
  doesPushMatchUser,
  handleMarkItApi,
  isAllowedOrigin,
  type PushAlertPayload,
  toUserProfile,
} from './server/apiHandler.ts';
import {
  getTenantBlockStatus,
  MarkItMultiTenantManager,
  SUPERADMIN_SCHOOL_ID,
} from './server/multiTenant.ts';
import { type PersistedSession, type StorePersistence } from './server/store.ts';
import { handleAdFrameRequest } from './server/adFrame.ts';
import { type StudentFeeLockNotice } from './src/types/markit.ts';

interface CfWebSocket extends WebSocket {
  accept(): void;
  serializeAttachment(attachment: unknown): void;
  deserializeAttachment(): unknown;
}

declare const WebSocketPair: {
  new (): { 0: WebSocket; 1: CfWebSocket };
};

interface CfSqlStorage {
  readonly databaseSize?:number;
  exec<T = Record<string, unknown>>(
    query: string,
    ...bindings: unknown[]
  ): { toArray(): T[] };
}

interface CfDurableObjectStorage {
  setAlarm(time:number):Promise<void>;
  getAlarm():Promise<number|null>;
  sql: CfSqlStorage;
  transactionSync<T>(fn: () => T): T;
}

interface CfDurableObjectState {
  storage: CfDurableObjectStorage;
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T>;
  waitUntil?(promise: Promise<unknown>): void;
  acceptWebSocket(ws: WebSocket): void;
  getWebSockets(): CfWebSocket[];
}

interface CfDurableObjectStub {
  fetch(request: Request): Promise<Response>;
}

interface CfDurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): CfDurableObjectStub;
}

interface CfFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  AI?: {run(model:string,input:unknown):Promise<{response?:string}>};
  GEMINI_API_KEY?: string;
  HXAI_TEACHER_MODEL?: string;
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
  BREVO_SENDER_NAME?: string;
  BREVO_WHATSAPP_SENDER?: string;
  BREVO_WHATSAPP_TEMPLATE_ID?: string;
  MARKIT_DO: CfDurableObjectNamespace;
  ASSETS: CfFetcher;
  ADMIN_PASSCODE?: string;
  ALLOWED_ORIGINS?: string;
  APP_URL?: string;
}

interface WsAttachment {
  token: string;
  schoolId: string;
  dateKey?: string;
}

const CHUNK_SIZE = 500_000;

export class MarkItDurableObject {
  private ctx: CfDurableObjectState;
  private env: Env;
  private manager!: MarkItMultiTenantManager;

  constructor(ctx: CfDurableObjectState, env: Env) {
    // These bindings are only available inside the school backend.
    if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
    if (env.HXAI_TEACHER_MODEL) process.env.HXAI_TEACHER_MODEL = env.HXAI_TEACHER_MODEL;
    if (env.BREVO_API_KEY) process.env.BREVO_API_KEY = env.BREVO_API_KEY;
    if (env.BREVO_SENDER_EMAIL) process.env.BREVO_SENDER_EMAIL = env.BREVO_SENDER_EMAIL;
    if (env.BREVO_SENDER_NAME) process.env.BREVO_SENDER_NAME = env.BREVO_SENDER_NAME;
    if (env.BREVO_WHATSAPP_SENDER) process.env.BREVO_WHATSAPP_SENDER = env.BREVO_WHATSAPP_SENDER;
    if (env.BREVO_WHATSAPP_TEMPLATE_ID) process.env.BREVO_WHATSAPP_TEMPLATE_ID = env.BREVO_WHATSAPP_TEMPLATE_ID;
    this.ctx = ctx;
    this.env = env;

    this.ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(
        'CREATE TABLE IF NOT EXISTS store_chunks (idx INTEGER PRIMARY KEY, chunk TEXT NOT NULL)'
      );
      this.ctx.storage.sql.exec(
        'CREATE TABLE IF NOT EXISTS store_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)'
      );
      // School snapshots can exceed one SQLite row once CVs are attached.
      this.ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS school_parts (k TEXT, idx INTEGER, v TEXT NOT NULL, PRIMARY KEY(k,idx))');

      const persistence: StorePersistence = {
        loadRaw: () => {
          const rows = this.ctx.storage.sql
            .exec<{ idx: number; chunk: string }>(
              'SELECT idx, chunk FROM store_chunks ORDER BY idx ASC'
            )
            .toArray();
          if (!rows.length) return null;
          return rows.map((r) => r.chunk).join('');
        },
        saveRaw: (json: string) => {
          this.ctx.storage.transactionSync(() => {
            this.ctx.storage.sql.exec('DELETE FROM store_chunks');
            for (let i = 0, idx = 0; i < json.length; i += CHUNK_SIZE, idx++) {
              this.ctx.storage.sql.exec(
                'INSERT INTO store_chunks (idx, chunk) VALUES (?, ?)',
                idx,
                json.slice(i, i + CHUNK_SIZE)
              );
            }
          });
        },
        loadSessionsRaw: () => {
          const rows = this.ctx.storage.sql
            .exec<{ v: string }>('SELECT v FROM store_kv WHERE k = ?', 'sessions')
            .toArray();
          return rows.length ? rows[0].v : null;
        },
        saveSessionsRaw: (json: string) => {
          this.ctx.storage.sql.exec(
            'INSERT OR REPLACE INTO store_kv (k, v) VALUES (?, ?)',
            'sessions',
            json
          );
        },
        databaseBytes:()=>this.ctx.storage.sql.databaseSize||0,
        measureSchool:(id:string)=>{
          const prefix='blob:'+id+':';
          return ['store_kv','school_parts'].reduce((total,table)=>total+Number(this.ctx.storage.sql.exec<{n:number}>('SELECT COALESCE(SUM(length(CAST(v AS BLOB))),0) AS n FROM '+table+' WHERE k=? OR substr(k,1,?)=?','school:'+id,prefix.length,prefix).toArray()[0]?.n||0),0)
        },
        loadKey: (key: string) => {
          const rows = this.ctx.storage.sql
            .exec<{ v: string }>('SELECT v FROM store_kv WHERE k = ?', key)
            .toArray();
          if (rows.length) return rows[0].v;
          const parts=this.ctx.storage.sql.exec<{v:string}>('SELECT v FROM school_parts WHERE k=? ORDER BY idx',key).toArray();
          return parts.length ? parts.map(p=>p.v).join('') : null;
        },
        saveKey: (key: string, json: string) => {
          const sql=this.ctx.storage.sql;
          this.ctx.storage.transactionSync(()=>{
            sql.exec('DELETE FROM school_parts WHERE k=?',key);
            if(json.length<=CHUNK_SIZE){
              sql.exec('INSERT OR REPLACE INTO store_kv (k,v) VALUES (?,?)',key,json);
              return;
            }
            sql.exec('DELETE FROM store_kv WHERE k=?',key);
            for(let start=0,idx=0;start<json.length;idx++){
              let end=Math.min(start+CHUNK_SIZE,json.length);
              if(/[\uD800-\uDBFF]/.test(json[end-1])) end--;
              sql.exec('INSERT INTO school_parts (k,idx,v) VALUES (?,?,?)',key,idx,json.slice(start,end));
              start=end;
            }
          });
        },
        deleteKey: (key: string) => {
          this.ctx.storage.sql.exec('DELETE FROM school_parts WHERE k=?',key);
          this.ctx.storage.sql.exec('DELETE FROM store_kv WHERE k = ?', key);
        },
      };

      this.manager = new MarkItMultiTenantManager({
        persistence,
        adminPasscode: env.ADMIN_PASSCODE || '',
      });
    });
  }

  async alarm() {
    const next=await escalate(this.manager,this.broadcastWorkspaceSync);
    await checkClassStartAlerts(this.manager,this.broadcastWorkspaceSync).catch(()=>0);
    await checkHolidayAlerts(this.manager,this.broadcastWorkspaceSync).catch(()=>0);
    if(Number.isFinite(next)) await this.scheduleReview(next);
  }

  private async scheduleReview(time=Date.now()+86400000) {
    const current=await this.ctx.storage.getAlarm();
    if(!current || current>time) await this.ctx.storage.setAlarm(time);
  }

  private broadcastWorkspaceSync = (
    schoolId: string,
    eventSummary?: { kind: string; message: string },
    pushAlert?: PushAlertPayload
  ) => {
    if(['coordination:ask','password_reset:requested','fees:proof','exams:result_submitted'].includes(eventSummary?.kind||''))
      this.ctx.waitUntil?.(this.scheduleReview());
    const tenant = this.manager.getSchoolById(schoolId);
    const store = this.manager.getSchoolStore(schoolId);
    if (!tenant || !store) return;

    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att?.token || att.schoolId !== schoolId) continue;
      const session = this.manager.getSession(att.token);
      if (!session || session.schoolId !== schoolId) continue;
      const userRecord = store.getUserById(session.userId);
      if (!userRecord || (userRecord.role==='coordinator' && userRecord.isActive===false)) continue;
      const matchedPush = doesPushMatchUser(pushAlert, userRecord)
        ? { title: pushAlert!.title, body: pushAlert!.body, tag: pushAlert!.tag }
        : null;
      try {
        ws.send(
          JSON.stringify({
            type: 'workspace:sync',
            event: eventSummary || null,
            pushAlert: matchedPush,
            user: toUserProfile(userRecord, tenant, store.getSchoolLogo()),
            workspace: store.getWorkspaceForUser(
              userRecord,
              att.dateKey || session.dateKey,
              undefined,
              { includeYearAnalytics: false }
            ),
          })
        );
      } catch {
        // ignore closed sockets
      }
    }
  };

  private handleSchoolLocked = (schoolId: string, reason: string) => {
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att || att.schoolId !== schoolId) continue;
      try {
        ws.send(
          JSON.stringify({
            type: 'school:locked',
            error: reason,
            schoolLocked: true,
          })
        );
        ws.close(4003, 'School locked');
      } catch {
        // ignore closed sockets
      }
    }
  };

  private handleUserLocked = (
    schoolId: string,
    userId: string,
    reason: string,
    feeNotice?: StudentFeeLockNotice
  ) => {
    const targetLower = userId.trim().toLowerCase();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att?.token || att.schoolId !== schoolId) continue;
      const session = this.manager.getSession(att.token);
      if (!session || session.userId.toLowerCase() !== targetLower) continue;
      try {
        ws.send(
          JSON.stringify({
            type: feeNotice ? 'fee:locked' : 'account:reset',
            error: reason,
            feeLocked: Boolean(feeNotice),
            feeNotice: feeNotice || null,
          })
        );
        ws.close(4003, 'User access restricted');
      } catch {
        // ignore
      }
    }
  };

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    const cors = buildCorsHeaders(origin, this.env.ALLOWED_ORIGINS, this.env.APP_URL, url.origin);

    try {
      if (url.pathname === '/__internal/tick' && request.headers.get('x-internal-cron') === '1') {
        await escalate(this.manager, this.broadcastWorkspaceSync).catch(() => Infinity);
        const sent = await checkClassStartAlerts(this.manager, this.broadcastWorkspaceSync).catch(() => 0);
        const holidaySent = await checkHolidayAlerts(this.manager, this.broadcastWorkspaceSync).catch(() => 0);
        return new Response(JSON.stringify({ ok: true, sent, holidaySent }), {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
      if (url.pathname === '/ws') {
        if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
          return new Response('Expected WebSocket upgrade', { status: 426 });
        }
        if (
          origin &&
          !isAllowedOrigin(origin, this.env.ALLOWED_ORIGINS, this.env.APP_URL, url.origin)
        ) {
          return new Response('Origin not allowed', { status: 403 });
        }
        const token = url.searchParams.get('token') || '';
        const dateKeyParam = url.searchParams.get('dateKey') || undefined;
        const session: PersistedSession | undefined = this.manager.getSession(token);
        if (!session) {
          return new Response('Unauthorized', { status: 401 });
        }

        const resolvedDate =
          dateKeyParam && /^\d{4}-\d{2}-\d{2}$/.test(dateKeyParam)
            ? dateKeyParam
            : session.dateKey;

        if (session.role === 'superadmin' || session.schoolId === SUPERADMIN_SCHOOL_ID) {
          const pair = new WebSocketPair();
          const client = pair[0];
          const server = pair[1];
          this.ctx.acceptWebSocket(server);
          server.serializeAttachment({
            token,
            schoolId: SUPERADMIN_SCHOOL_ID,
            dateKey: resolvedDate,
          } satisfies WsAttachment);
          server.send(
            JSON.stringify({
              type: 'workspace:sync',
              event: null,
              pushAlert: null,
              user: this.manager.toSuperAdminProfile(),
              workspace: this.manager.getSuperAdminWorkspace(),
            })
          );
          return new Response(null, { status: 101, webSocket: client } as ResponseInit & {
            webSocket: WebSocket;
          });
        }

        const schoolId = session.schoolId || 'school-main';
        const tenant = this.manager.getSchoolById(schoolId);
        const store = tenant ? this.manager.getSchoolStore(tenant.id) : null;
        if (!tenant || !store) {
          return new Response('Unauthorized', { status: 401 });
        }
        const block = getTenantBlockStatus(tenant);
        if (block.blocked) {
          return new Response(
            JSON.stringify({ error: block.reason, schoolLocked: true }),
            {
              status: 403,
              headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
            }
          );
        }

        const pair = new WebSocketPair();
        const client = pair[0];
        const server = pair[1];

        this.ctx.acceptWebSocket(server);
        server.serializeAttachment({
          token,
          schoolId: tenant.id,
          dateKey: resolvedDate,
        } satisfies WsAttachment);

        const userRecord = store.getUserById(session.userId);
        if (userRecord && !(userRecord.role==='coordinator' && userRecord.isActive===false)) {
          server.send(
            JSON.stringify({
              type: 'workspace:sync',
              event: null,
              pushAlert: null,
              user: toUserProfile(userRecord, tenant, store.getSchoolLogo()),
              workspace: store.getWorkspaceForUser(userRecord, resolvedDate, undefined, {
                includeYearAnalytics: false,
              }),
            })
          );
        }

        return new Response(null, { status: 101, webSocket: client } as ResponseInit & {
          webSocket: WebSocket;
        });
      }

      const apiResponse = await handleMarkItApi(request, {
        manager: this.manager,
        diaryModel:this.env.AI?async input=>{
          // Bound the shared daily translation allowance and never persist the transcript here.
          const day=new Date().toISOString().slice(0,10);
          const sql=this.ctx.storage.sql;
          const key='diary-usage';
          const row=sql.exec<{v:string}>('SELECT v FROM store_kv WHERE k=?',key).toArray()[0];
          const count=row?.v.startsWith(day)?Number(row.v.slice(11)):0;
          if(count>=100)throw Error('Daily translation allowance reached.');
          sql.exec('INSERT OR REPLACE INTO store_kv(k,v) VALUES (?,?)',key,day+' '+(count+1));
          return this.env.AI!.run('@cf/meta/llama-3.1-8b-instruct-fast',input)
        }:undefined,
        broadcastWorkspaceSync: this.broadcastWorkspaceSync,
        onSchoolLocked: this.handleSchoolLocked,
        onUserLocked: this.handleUserLocked,
        scheduleBackgroundTask: (promise) => this.ctx.waitUntil?.(promise),
        allowedOriginsEnv: this.env.ALLOWED_ORIGINS,
        appUrlEnv: this.env.APP_URL,
        requestOrigin: url.origin,
        storageMode: 'cloudflare-do-sqlite',
      });

      if (apiResponse) return apiResponse;

      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Worker database request failed';
      return new Response(JSON.stringify({ error: msg }), {
        status: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
      });
    }
  }

  async webSocketMessage(ws: CfWebSocket, message: string | ArrayBuffer): Promise<void> {
    try {
      const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
      const msg = JSON.parse(text) as { type?: string; dateKey?: string };
      const att = ws.deserializeAttachment() as WsAttachment | null;
      if (!att?.token) return;
      const session = this.manager.getSession(att.token);
      if (!session || session.schoolId === SUPERADMIN_SCHOOL_ID) return;

      const tenant = this.manager.getSchoolById(att.schoolId);
      const store = tenant ? this.manager.getSchoolStore(tenant.id) : null;
      if (!tenant || !store) return;

      const block = getTenantBlockStatus(tenant);
      if (block.blocked) {
        ws.send(
          JSON.stringify({
            type: 'school:locked',
            error: block.reason,
            schoolLocked: true,
          })
        );
        ws.close(4003, 'School locked');
        return;
      }

      if (msg.type === 'set-date' && msg.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(msg.dateKey)) {
        this.manager.updateSessionDate(session.token, msg.dateKey);
        ws.serializeAttachment({
          token: att.token,
          schoolId: att.schoolId,
          dateKey: msg.dateKey,
        } satisfies WsAttachment);
        const u = store.getUserById(session.userId);
        if (u && !(u.role==='coordinator' && u.isActive===false)) {
          ws.send(
            JSON.stringify({
              type: 'workspace:sync',
              event: null,
              pushAlert: null,
              user: toUserProfile(u, tenant, store.getSchoolLogo()),
              workspace: store.getWorkspaceForUser(u, msg.dateKey, undefined, {
                includeYearAnalytics: false,
              }),
            })
          );
        }
      }
    } catch {
      // ignore invalid frames
    }
  }

  async webSocketClose(ws: CfWebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // already closed
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/app-ads.txt') {
      return new Response('google.com, pub-7139692476555096, DIRECT, f08c47fec0942fa0\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }
    if (url.pathname === '/ad-frame') {
      return handleAdFrameRequest(request, true);
    }
    if (url.pathname.startsWith('/api/') || url.pathname === '/ws') {
      if (!env.MARKIT_DO) {
        return new Response(
          JSON.stringify({
            error:
              'Database binding MARKIT_DO is missing. Deploy via Workers Builds (npx wrangler deploy) using wrangler.toml.',
          }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }
        );
      }
      try {
        const id = env.MARKIT_DO.idFromName('markit-campus-main');
        const stub = env.MARKIT_DO.get(id);
        return await stub.fetch(request);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloudflare Worker error';
        return new Response(JSON.stringify({ error: msg }), {
          status: 500,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        });
      }
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    if (!env.MARKIT_DO) return;
    try {
      const id = env.MARKIT_DO.idFromName('markit-campus-main');
      const stub = env.MARKIT_DO.get(id);
      await stub.fetch(new Request('https://internal/__internal/tick', {
        method: 'POST',
        headers: { 'x-internal-cron': '1' },
      }));
    } catch {
      // keep cron non-throwing
    }
  },
};
