import {escalate, checkClassStartAlerts, checkHolidayAlerts} from './server/escalations';
import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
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
import { createNodePersistence, getActivePersistenceDir } from './server/nodePersistence.ts';
import { type PersistedSession, type StoredUserRecord } from './server/store.ts';
import { handleAdFrameRequest } from './server/adFrame.ts';
import { type StudentFeeLockNotice, type UserRole } from './src/types/markit.ts';

type ActiveSession = PersistedSession;

interface AuthedRequest extends Request {
  session?: ActiveSession;
  userRecord?: StoredUserRecord;
}

const PORT = Number(process.env.PORT || 3000);
const manager = new MarkItMultiTenantManager({
  persistence: createNodePersistence(),
  adminPasscode: process.env.ADMIN_PASSCODE || '',
});
const wsClients = new Map<WebSocket, ActiveSession>();

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const session = manager.getSession(token);
  if (!session) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  if (session.role === 'superadmin' || session.schoolId === SUPERADMIN_SCHOOL_ID) {
    req.session = session;
    req.userRecord = manager.getSuperAdminUserRecord();
    next();
    return;
  }
  const schoolId = session.schoolId || 'school-main';
  const tenant = manager.getSchoolById(schoolId);
  const store = tenant ? manager.getSchoolStore(tenant.id) : null;
  if (!tenant || !store) {
    res.status(401).json({ error: 'School no longer exists' });
    return;
  }
  const block = getTenantBlockStatus(tenant);
  if (block.blocked) {
    res.status(403).json({ error: block.reason, schoolLocked: true });
    return;
  }
  const userRecord = store.getUserById(session.userId);
  if (!userRecord) {
    res.status(401).json({ error: 'Account no longer exists' });
    return;
  }
  const feeNotice = store.getStudentFeeLockStatus(userRecord);
  if (feeNotice) {
    res.status(403).json({ error: feeNotice.reason, feeLocked: true, feeNotice });
    return;
  }
  req.session = session;
  req.userRecord = userRecord;
  next();
}

function requireRole(...allowed: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.userRecord || !allowed.includes(req.userRecord.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

setInterval(()=>{
  void escalate(manager,broadcastWorkspaceSync).catch(console.error);
  void checkClassStartAlerts(manager,broadcastWorkspaceSync).catch(console.error);
  void checkHolidayAlerts(manager,broadcastWorkspaceSync).catch(console.error);
},60000).unref();

function broadcastWorkspaceSync(
  schoolId: string,
  eventSummary?: { kind: string; message: string },
  pushAlert?: PushAlertPayload
) {
  const tenant = manager.getSchoolById(schoolId);
  const store = manager.getSchoolStore(schoolId);
  if (!tenant || !store) return;

  for (const [ws, session] of wsClients.entries()) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    if ((session.schoolId || 'school-main') !== schoolId) continue;
    const userRecord = store.getUserById(session.userId);
    if (!userRecord) continue;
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
          workspace: {
            ...store.getWorkspaceForUser(userRecord, session.dateKey),
            hxaiAccess: manager.resolveHxAIAccess(tenant.id, userRecord.role),
            ...(userRecord.role === 'admin'
              ? { schoolFirebaseConfig: tenant.customFirebaseConfig || null }
              : {}),
          },
        })
      );
    } catch {
      // ignore closed socket errors
    }
  }
}

function handleSchoolLocked(schoolId: string, reason: string) {
  for (const [ws, session] of wsClients.entries()) {
    if ((session.schoolId || 'school-main') !== schoolId) continue;
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'school:locked',
            error: reason,
            schoolLocked: true,
            rechargePhone: manager.getRechargePhone(),
            rechargeMessage: manager.getRechargeMessage(),
          })
        );
      }
      ws.close(4003, 'School locked');
    } catch {
      // ignore
    }
  }
}

function handleUserLocked(
  schoolId: string,
  userId: string,
  reason: string,
  feeNotice?: StudentFeeLockNotice
) {
  const targetLower = userId.trim().toLowerCase();
  for (const [ws, session] of wsClients.entries()) {
    if ((session.schoolId || 'school-main') !== schoolId) continue;
    if (session.userId.toLowerCase() !== targetLower) continue;
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: feeNotice ? 'fee:locked' : 'account:reset',
            error: reason,
            feeLocked: Boolean(feeNotice),
            feeNotice: feeNotice || null,
          })
        );
      }
      ws.close(4003, 'User access restricted');
    } catch {
      // ignore
    }
  }
}

async function startServer() {
  const app = express();

  app.use((req, res, next) => {
    const cors = buildCorsHeaders(
      req.headers.origin,
      process.env.ALLOWED_ORIGINS || '',
      process.env.APP_URL || ''
    );
    Object.entries(cors).forEach(([k, v]) => res.setHeader(k, v));
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Node-only Admin Source Archive Exports
  app.get('/api/desktop-project.zip', requireAuth, requireRole('admin', 'superadmin'), async (_req, res) => {
    const rootDir = path.resolve(process.cwd(), 'desktop-app');
    if (!fs.existsSync(rootDir)) {
      res.status(404).json({ error: 'Desktop app directory not found.' });
      return;
    }
    const { execFile } = await import('child_process');
    const outZip = '/tmp/markit-desktop-app.zip';
    const pyScript = `
import os, zipfile
root = ${JSON.stringify(rootDir)}
out = ${JSON.stringify(outZip)}
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for folder, _, filenames in os.walk(root):
        if 'node_modules' in folder or 'dist' in folder:
            continue
        for fn in filenames:
            fp = os.path.join(folder, fn)
            arc = os.path.join('MarkItCampus-Desktop', os.path.relpath(fp, root))
            zf.write(fp, arc)
`;
    execFile('python3', ['-c', pyScript], (err) => {
      if (err || !fs.existsSync(outZip)) {
        res.status(500).json({ error: 'Could not bundle Desktop app zip.' });
        return;
      }
      res.download(outZip, 'MarkItCampus-Desktop.zip');
    });
  });

  // Delegate all core /api/* endpoints to the shared runtime-agnostic handler
  app.use('/api', express.text({ type: '*/*', limit: '10mb' }), async (req, res) => {
    const fullUrl = `${req.protocol}://${req.get('host') || 'localhost'}${req.originalUrl}`;
    const headers = new Headers();
    for (const [key, val] of Object.entries(req.headers)) {
      if (typeof val === 'string') headers.set(key, val);
      else if (Array.isArray(val)) headers.set(key, val.join(', '));
    }
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const webReq = new Request(fullUrl, {
      method: req.method,
      headers,
      body: hasBody && typeof req.body === 'string' ? req.body : undefined,
    });

    const webRes = await handleMarkItApi(webReq, {
      manager,
      broadcastWorkspaceSync,
      onSchoolLocked: handleSchoolLocked,
      onUserLocked: handleUserLocked,
      scheduleBackgroundTask: (p) => {
        void p;
      },
      allowedOriginsEnv: process.env.ALLOWED_ORIGINS || '',
      appUrlEnv: process.env.APP_URL || '',
      storageMode: 'node-json',
      onUserIdRedirects: (schoolId, redirectMap) => {
        for (const sess of wsClients.values()) {
          if ((sess.schoolId || 'school-main') === schoolId) {
            const nextId = redirectMap.get(sess.userId.toLowerCase());
            if (nextId) sess.userId = nextId;
          }
        }
      },
    });

    if (!webRes) {
      res.status(404).json({ error: `API route not found: ${req.originalUrl}` });
      return;
    }

    res.status(webRes.status);
    webRes.headers.forEach((v, k) => res.setHeader(k, v));
    res.send(await webRes.text());
  });

  // Explicit /downloads binary route (never fall back to SPA HTML for .exe/.apk)
  const downloadsDir = fs.existsSync(path.resolve(process.cwd(), 'public/downloads'))
    ? path.resolve(process.cwd(), 'public/downloads')
    : path.resolve(process.cwd(), 'dist/downloads');
  app.use(
    '/downloads',
    express.static(downloadsDir, {
      setHeaders: (res, filePath) => {
        res.setHeader('Cache-Control', 'no-store');
        if (filePath.endsWith('.exe')) {
          res.setHeader('Content-Type', 'application/vnd.microsoft.portable-executable');
          res.setHeader('Content-Disposition', `attachment; filename="${path.basename(filePath)}"`);
        } else if (filePath.endsWith('.apk')) {
          res.setHeader('Content-Type', 'application/vnd.android.package-archive');
          res.setHeader('Content-Disposition', `attachment; filename="${path.basename(filePath)}"`);
        }
      },
    })
  );

  // AdMob Seller Verification (/app-ads.txt)
  app.get('/app-ads.txt', (_req, res) => {
    const cfg = manager.getAdsterraConfig();
    const rawPubSource = cfg.admobAppId || cfg.admobRewardedUnitId || cfg.admobWebPublisherId || '';
    const pubMatch = rawPubSource.match(/pub-\d{10,20}/);
    const pubId = pubMatch ? pubMatch[0] : 'pub-7139692476555096';
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(`google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`);
  });

  // Same-origin HTTPS ad container endpoint (replaces about:srcdoc for reliable Adsterra impressions & clicks)
  app.get('/ad-frame', async (req, res) => {
    try {
      const cfg = manager.getAdsterraConfig();
      const fullUrl = `${req.protocol}://${req.get('host') || 'localhost'}${req.originalUrl}`;
      const webRes = handleAdFrameRequest(new Request(fullUrl, { method: 'GET' }), cfg.blockAdultAds !== false);
      res.status(webRes.status);
      webRes.headers.forEach((v, k) => res.setHeader(k, v));
      res.send(await webRes.text());
    } catch {
      if (!res.headersSent) res.status(500).end();
    }
  });

  // Frontend Hosting
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const origin = req.headers.origin;
    if (
      origin &&
      !isAllowedOrigin(origin, process.env.ALLOWED_ORIGINS || '', process.env.APP_URL || '')
    ) {
      ws.close(4003, 'Origin not allowed');
      return;
    }
    const reqUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const token = reqUrl.searchParams.get('token') || '';
    const dateKeyParam = reqUrl.searchParams.get('dateKey') || undefined;
    const session = manager.getSession(token);
    if (!session) {
      ws.close(4001, 'Unauthorized');
      return;
    }
    if (dateKeyParam && /^\d{4}-\d{2}-\d{2}$/.test(dateKeyParam)) {
      session.dateKey = dateKeyParam;
    }
    wsClients.set(ws, session);

    if (session.role === 'superadmin' || session.schoolId === SUPERADMIN_SCHOOL_ID) {
      ws.send(
        JSON.stringify({
          type: 'workspace:sync',
          event: null,
          pushAlert: null,
          user: manager.toSuperAdminProfile(),
          workspace: manager.getSuperAdminWorkspace(),
        })
      );
    } else {
      const schoolId = session.schoolId || 'school-main';
      const tenant = manager.getSchoolById(schoolId);
      const store = tenant ? manager.getSchoolStore(tenant.id) : null;
      if (!tenant || !store) {
        ws.close(4001, 'School not found');
        return;
      }
      const block = getTenantBlockStatus(tenant);
      if (block.blocked) {
        ws.send(
          JSON.stringify({
            type: 'school:locked',
            error: block.reason,
            schoolLocked: true,
            rechargePhone: manager.getRechargePhone(),
            rechargeMessage: manager.getRechargeMessage(),
          })
        );
        ws.close(4003, 'School locked');
        return;
      }
      const userRecord = store.getUserById(session.userId);
      if (userRecord) {
        const feeNotice = store.getStudentFeeLockStatus(userRecord);
        if (feeNotice) {
          ws.send(
            JSON.stringify({
              type: 'fee:locked',
              error: feeNotice.reason,
              feeLocked: true,
              feeNotice,
            })
          );
          ws.close(4003, 'Fee overdue');
          return;
        }
        ws.send(
          JSON.stringify({
            type: 'workspace:sync',
            event: null,
            pushAlert: null,
            user: toUserProfile(userRecord, tenant, store.getSchoolLogo()),
            workspace: {
              ...store.getWorkspaceForUser(userRecord, session.dateKey),
              hxaiAccess: manager.resolveHxAIAccess(tenant.id, userRecord.role),
              ...(userRecord.role === 'admin'
                ? { schoolFirebaseConfig: tenant.customFirebaseConfig || null }
                : {}),
            },
          })
        );
      }
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; dateKey?: string };
        if (session.role === 'superadmin' || session.schoolId === SUPERADMIN_SCHOOL_ID) return;
        const schoolId = session.schoolId || 'school-main';
        const tenant = manager.getSchoolById(schoolId);
        const store = tenant ? manager.getSchoolStore(tenant.id) : null;
        if (!tenant || !store) return;
        const block = getTenantBlockStatus(tenant);
        if (block.blocked) {
          ws.send(
            JSON.stringify({
              type: 'school:locked',
              error: block.reason,
              schoolLocked: true,
              rechargePhone: manager.getRechargePhone(),
              rechargeMessage: manager.getRechargeMessage(),
            })
          );
          ws.close(4003, 'School locked');
          return;
        }
        if (
          msg.type === 'set-date' &&
          msg.dateKey &&
          /^\d{4}-\d{2}-\d{2}$/.test(msg.dateKey)
        ) {
          session.dateKey = msg.dateKey;
          const u = store.getUserById(session.userId);
          if (u && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'workspace:sync',
                event: null,
                pushAlert: null,
                user: toUserProfile(u, tenant, store.getSchoolLogo()),
                workspace: {
                  ...store.getWorkspaceForUser(u, session.dateKey),
                  hxaiAccess: manager.resolveHxAIAccess(tenant.id, u.role),
                  ...(u.role === 'admin'
                    ? { schoolFirebaseConfig: tenant.customFirebaseConfig || null }
                    : {}),
                },
              })
            );
          }
        }
      } catch {
        // ignore invalid client frames
      }
    });

    ws.on('close', () => {
      wsClients.delete(ws);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MarkIt full-stack server listening on http://0.0.0.0:${PORT}`);
    console.log(`Persistent storage directory: ${getActivePersistenceDir()}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MarkIt server:', err);
  process.exit(1);
});
