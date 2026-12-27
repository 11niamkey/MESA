import { initializeApp } from 'firebase/app';
import { initializeFirestore, memoryLocalCache, doc, getDocFromServer } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import firebaseConfig from './firebase-applet-config.json';

// The app remains fully functional without Firebase (falls back to in-memory
// state). Once `firebase-applet-config.json` is populated with a real project,
// all data automatically syncs to Firestore and across devices.
export const isFirebaseConfigured: boolean = Boolean(
  firebaseConfig &&
    (firebaseConfig as { apiKey?: string }).apiKey &&
    (firebaseConfig as { projectId?: string }).projectId
);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export let app: ReturnType<typeof initializeApp> | null = null;
export let db: any = null;
export let auth: any = null;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  rethrow = false
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider: { providerId?: string; email?: string }) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  if (rethrow) {
    throw new Error(JSON.stringify(errInfo));
  }
  return errInfo;
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Verifica la connessione a Firebase.');
    }
  }
}

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
  // Usa memoryLocalCache per evitare dati stantii salvati su disco e conflitti tra più schede o dispositivi
  db = databaseId
    ? initializeFirestore(app, { localCache: memoryLocalCache() }, databaseId)
    : initializeFirestore(app, { localCache: memoryLocalCache() });
  auth = getAuth(app);

  void testConnection();
}
