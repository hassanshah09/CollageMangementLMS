import fs from 'node:fs';
import path from 'node:path';
import type { StorePersistence } from './store.ts';

function resolveDataDirectory(customPath?: string): string {
  if (customPath) return path.dirname(customPath);
  const envDir = (process.env.MARKIT_DATA_DIR || process.env.DATA_DIR || '').trim();
  if (envDir) {
    return path.resolve(envDir);
  }
  return path.resolve(process.cwd(), 'data');
}

function migrateInitialDataIfNeeded(targetDir: string) {
  const legacyDir = path.resolve(process.cwd(), 'data');
  if (path.resolve(targetDir) === legacyDir) return;
  if (!fs.existsSync(legacyDir)) return;
  try {
    const existingTargetFiles = fs.existsSync(targetDir) ? fs.readdirSync(targetDir) : [];
    const hasRegistryInTarget = existingTargetFiles.some((f) => f === 'kv_mt_registry.json');
    if (hasRegistryInTarget) return;

    fs.mkdirSync(targetDir, { recursive: true });
    for (const entry of fs.readdirSync(legacyDir)) {
      if (!entry.endsWith('.json')) continue;
      const src = path.join(legacyDir, entry);
      const dst = path.join(targetDir, entry);
      if (!fs.existsSync(dst) && fs.statSync(src).isFile()) {
        fs.copyFileSync(src, dst);
      }
    }
  } catch {
    // Non-fatal: continue cleanly with targetDir
  }
}

function writeAtomicWithBackup(targetPath: string, content: string) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${targetPath}.tmp.${process.pid}`;
  const bakPath = `${targetPath}.bak`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  if (fs.existsSync(targetPath)) {
    try {
      fs.copyFileSync(targetPath, bakPath);
    } catch {
      // ignore backup copy warning
    }
  }
  fs.renameSync(tmpPath, targetPath);
}

function readWithBackupFallback(targetPath: string): string | null {
  const bakPath = `${targetPath}.bak`;
  if (fs.existsSync(targetPath)) {
    try {
      const raw = fs.readFileSync(targetPath, 'utf8');
      if (raw && raw.trim().length > 0) return raw;
    } catch {
      // fall through to backup recovery
    }
  }
  if (fs.existsSync(bakPath)) {
    try {
      const bakRaw = fs.readFileSync(bakPath, 'utf8');
      if (bakRaw && bakRaw.trim().length > 0) return bakRaw;
    } catch {
      return null;
    }
  }
  return null;
}

export function getActivePersistenceDir(customFilePath?: string): string {
  return resolveDataDirectory(customFilePath);
}

export function createNodePersistence(customFilePath?: string): StorePersistence {
  const dir = resolveDataDirectory(customFilePath);
  const filePath = customFilePath || path.join(dir, 'markit-store.json');
  let migrated = false;

  const ensureDir = () => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!migrated) {
      migrated = true;
      migrateInitialDataIfNeeded(dir);
    }
  };

  const keyFile = (key: string) => {
    const safe = key.replace(/[^a-zA-Z0-9._-]/g, '_');
    return path.join(dir, `kv_${safe}.json`);
  };

  return {
    loadRaw() {
      ensureDir();
      return readWithBackupFallback(filePath);
    },
    saveRaw(json: string) {
      ensureDir();
      writeAtomicWithBackup(filePath, json);
    },
    measureSchool(id:string){
      ensureDir();
      const prefix=path.basename(keyFile('blob:'+id+':'),'.json');
      return fs.readdirSync(dir).filter(n=>n===path.basename(keyFile('school:'+id))||n.startsWith(prefix)&&n.endsWith('.json')).reduce((total,n)=>total+fs.statSync(path.join(dir,n)).size,0);
    },
    loadKey(key: string) {
      ensureDir();
      return readWithBackupFallback(keyFile(key));
    },
    saveKey(key: string, json: string) {
      ensureDir();
      writeAtomicWithBackup(keyFile(key), json);
    },
    deleteKey(key: string) {
      ensureDir();
      const target = keyFile(key);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
      const bak = `${target}.bak`;
      if (fs.existsSync(bak)) {
        fs.unlinkSync(bak);
      }
    },
  };
}
