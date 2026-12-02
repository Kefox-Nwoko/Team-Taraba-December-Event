import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import {
  deriveAdminKeyHash,
  hashPasscodeScrypt,
  signAdminToken,
  timingSafeEqualStrings,
  verifyAdminToken,
  verifyPasscodeScrypt,
  type StoredAdminAuth,
} from './server/adminAuth.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const ADMIN_AUTH_FILE = path.resolve(process.cwd(), 'data', 'admin-auth.json');
const FIREBASE_CONFIG_PATH = path.resolve(process.cwd(), 'firebase-applet-config.json');

interface FirebaseConfigLite {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

let cachedFirebaseConfig: FirebaseConfigLite | null = null;

async function getFirebaseConfig(): Promise<FirebaseConfigLite> {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  const raw = await fs.readFile(FIREBASE_CONFIG_PATH, 'utf8');
  cachedFirebaseConfig = JSON.parse(raw) as FirebaseConfigLite;
  return cachedFirebaseConfig;
}

function getEnvPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  return val && val.length > 0 ? val : null;
}

async function readStoredAdminAuth(): Promise<StoredAdminAuth | null> {
  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminAuth>;
    if (
      typeof parsed.salt === 'string' &&
      typeof parsed.scryptHash === 'string' &&
      typeof parsed.createdAtMs === 'number'
    ) {
      return parsed as StoredAdminAuth;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeStoredAdminAuth(authRecord: StoredAdminAuth): Promise<void> {
  const dir = path.dirname(ADMIN_AUTH_FILE);
  await fs.mkdir(dir, { recursive: true });
  const tempFile = `${ADMIN_AUTH_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(authRecord, null, 2), { encoding: 'utf8', mode: 0o600 });
  await fs.rename(tempFile, ADMIN_AUTH_FILE);
}

async function isOrganizerConfiguredInFirestore(): Promise<boolean> {
  try {
    const cfg = await getFirebaseConfig();
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents/adminStatus/organizer?key=${encodeURIComponent(cfg.apiKey)}`;
    const response = await fetch(url, { method: 'GET' });
    if (response.ok) return true;
    return false;
  } catch {
    return false;
  }
}

async function firestoreCommitOrganizerCreate(
  keyHash: string,
): Promise<'created' | 'already_exists' | 'error'> {
  try {
    const cfg = await getFirebaseConfig();
    const configDocName = `projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents/adminConfig/organizer`;
    const statusDocName = `projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents/adminStatus/organizer`;
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents:commit?key=${encodeURIComponent(cfg.apiKey)}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        writes: [
          {
            currentDocument: { exists: false },
            update: {
              name: configDocName,
              fields: {
                keyHash: { stringValue: keyHash },
                lastVerifiedAtMs: { integerValue: String(Date.now()) },
              },
            },
            updateTransforms: [
              {
                fieldPath: 'createdAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
          },
          {
            currentDocument: { exists: false },
            update: {
              name: statusDocName,
              fields: {
                configured: { booleanValue: true },
              },
            },
            updateTransforms: [
              {
                fieldPath: 'updatedAt',
                setToServerValue: 'REQUEST_TIME',
              },
            ],
          },
        ],
      }),
    });

    if (response.ok) return 'created';
    const text = await response.text();
    if (response.status === 409 || text.includes('ALREADY_EXISTS') || text.includes('PERMISSION_DENIED')) {
      return 'already_exists';
    }
    return 'error';
  } catch {
    return 'error';
  }
}

async function firestoreVerifyOrganizerKey(
  keyHash: string,
): Promise<'matched' | 'denied' | 'not_found' | 'error'> {
  try {
    const cfg = await getFirebaseConfig();
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents/adminConfig/organizer?updateMask.fieldPaths=keyHash&updateMask.fieldPaths=lastVerifiedAtMs&currentDocument.exists=true&key=${encodeURIComponent(cfg.apiKey)}`;
    const response = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          keyHash: { stringValue: keyHash },
          lastVerifiedAtMs: { integerValue: String(Date.now()) },
        },
      }),
    });

    if (response.ok) return 'matched';
    if (response.status === 404) return 'not_found';
    if (response.status === 403) {
      const configured = await isOrganizerConfiguredInFirestore();
      return configured ? 'denied' : 'not_found';
    }
    return 'error';
  } catch {
    return 'error';
  }
}

async function ensureEnvAdminInitialized(envPass: string): Promise<void> {
  const keyHash = deriveAdminKeyHash(envPass);
  const state = await firestoreVerifyOrganizerKey(keyHash);
  if (state === 'not_found') {
    await firestoreCommitOrganizerCreate(keyHash);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  const startupEnvPass = getEnvPasscode();
  if (startupEnvPass) {
    void ensureEnvAdminInitialized(startupEnvPass);
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: Date.now() });
  });

  app.get('/api/admin/status', async (_req: Request, res: Response) => {
    const envPass = getEnvPasscode();
    if (envPass) {
      res.json({ configured: true, mode: 'env' });
      return;
    }

    const stored = await readStoredAdminAuth();
    if (stored) {
      res.json({ configured: true, mode: 'claimed' });
      return;
    }

    const remoteConfigured = await isOrganizerConfiguredInFirestore();
    res.json({
      configured: remoteConfigured,
      mode: remoteConfigured ? 'claimed' : 'locked',
    });
  });

  app.post('/api/admin/setup', (_req: Request, res: Response) => {
    res.status(403).json({
      error:
        'Public admin creation is disabled. Only the single owner passcode configured in environment settings is permitted.',
    });
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const rawPasscode = (req.body as { passcode?: unknown })?.passcode;
    if (typeof rawPasscode !== 'string' || !rawPasscode.trim()) {
      res.status(400).json({ error: 'Please enter the admin passcode.' });
      return;
    }
    const passcode = rawPasscode.trim();
    const keyHash = deriveAdminKeyHash(passcode);

    const envPass = getEnvPasscode();
    if (envPass) {
      if (!timingSafeEqualStrings(passcode, envPass)) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      // Ensure Firestore organizer config is initialized when using ADMIN_PASSCODE
      const verifyState = await firestoreVerifyOrganizerKey(keyHash);
      if (verifyState === 'not_found') {
        await firestoreCommitOrganizerCreate(keyHash);
      }
      const token = signAdminToken(SESSION_SECRET);
      res.json({ ok: true, token, adminKeyHash: keyHash });
      return;
    }

    const stored = await readStoredAdminAuth();
    if (stored) {
      if (!verifyPasscodeScrypt(passcode, stored)) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      const verifyState = await firestoreVerifyOrganizerKey(keyHash);
      if (verifyState === 'not_found') {
        await firestoreCommitOrganizerCreate(keyHash);
      }
      const token = signAdminToken(SESSION_SECRET);
      res.json({ ok: true, token, adminKeyHash: keyHash });
      return;
    }

    const remoteCheck = await firestoreVerifyOrganizerKey(keyHash);
    if (remoteCheck === 'matched') {
      try {
        const { salt, scryptHash } = hashPasscodeScrypt(passcode);
        await writeStoredAdminAuth({
          salt,
          scryptHash,
          createdAtMs: Date.now(),
        });
      } catch {
        // Optional local cache may be skipped on read-only deployment filesystems
      }
      const token = signAdminToken(SESSION_SECRET);
      res.json({ ok: true, token, adminKeyHash: keyHash });
      return;
    }

    if (remoteCheck === 'not_found') {
      res.status(400).json({ error: 'Admin passcode has not been created yet.' });
      return;
    }

    res.status(401).json({ error: 'Incorrect admin passcode.' });
  });

  app.get('/api/admin/verify', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!verifyAdminToken(token, SESSION_SECRET)) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
