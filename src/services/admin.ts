import {
  doc,
  serverTimestamp,
  type Transaction,
  type WriteBatch,
} from 'firebase/firestore';
import { db } from '../firebase.ts';

const ADMIN_ACTIONS_COLLECTION = 'adminActions';
const ADMIN_LATEST_ACTION_ID = 'latest';

export interface AdminStatusResponse {
  configured: boolean;
  mode: 'env' | 'claimed' | 'locked';
}

export interface AdminAuthSession {
  token: string;
  adminKeyHash: string;
}

export class AdminAuthError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AdminAuthError';
    this.status = status;
  }
}

export async function fetchAdminStatus(): Promise<AdminStatusResponse> {
  const res = await fetch('/api/admin/status', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new AdminAuthError('Unable to check admin status.', res.status);
  }
  return (await res.json()) as AdminStatusResponse;
}

export async function loginAdminPasscode(passcode: string): Promise<AdminAuthSession> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    adminKeyHash?: string;
    error?: string;
  };
  if (!res.ok || !data.token || !data.adminKeyHash) {
    throw new AdminAuthError(data.error || 'Incorrect admin passcode.', res.status);
  }
  return { token: data.token, adminKeyHash: data.adminKeyHash };
}

export async function verifyAdminSessionToken(token: string): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetch('/api/admin/verify', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { authenticated?: boolean };
    return data.authenticated === true;
  } catch {
    return false;
  }
}

export function stampAdminActionInBatch(batch: WriteBatch, adminKeyHash: string): void {
  batch.set(doc(db, ADMIN_ACTIONS_COLLECTION, ADMIN_LATEST_ACTION_ID), {
    keyHash: adminKeyHash,
    updatedAt: serverTimestamp(),
  });
}

export function stampAdminActionInTransaction(tx: Transaction, adminKeyHash: string): void {
  tx.set(doc(db, ADMIN_ACTIONS_COLLECTION, ADMIN_LATEST_ACTION_ID), {
    keyHash: adminKeyHash,
    updatedAt: serverTimestamp(),
  });
}
