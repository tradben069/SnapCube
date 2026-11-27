import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate Firestore connection on initial app boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export type SupportedLang = 'fr' | 'en' | 'ar' | 'es' | 'de';
export type ThemeMode = 'light' | 'dark';

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  language: SupportedLang;
  theme: ThemeMode;
  solvesCount: number;
}

export interface SavedSolveDoc {
  id: string;
  uid: string;
  initialState: string;
  movesNotation: string;
  moveCount: number;
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function ensureUserProfile(
  user: User,
  defaultLang: SupportedLang,
  defaultTheme: ThemeMode
): Promise<UserProfileDoc | null> {
  if (!user.emailVerified) return null;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid ?? user.uid),
        displayName: String(data.displayName ?? user.displayName ?? 'Cubix User').slice(0, 80),
        language: (['fr', 'en', 'ar', 'es', 'de'].includes(data.language)
          ? data.language
          : defaultLang) as SupportedLang,
        theme: data.theme === 'light' ? 'light' : 'dark',
        solvesCount: typeof data.solvesCount === 'number' ? data.solvesCount : 0,
      };
    }

    const safeName = (user.displayName || user.email?.split('@')[0] || 'Cubix User')
      .trim()
      .slice(0, 80) || 'Cubix User';

    await setDoc(ref, {
      uid: user.uid,
      displayName: safeName,
      language: defaultLang,
      theme: defaultTheme,
      solvesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName: safeName,
      language: defaultLang,
      theme: defaultTheme,
      solvesCount: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreference(
  user: User,
  patch: Partial<{ language: SupportedLang; theme: ThemeMode }>
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}`;
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordUserSolve(
  user: User,
  initialState: string,
  movesNotation: string,
  moveCount: number,
  currentSolvesCount: number
): Promise<void> {
  if (!user.emailVerified) return;
  if (!/^[URFDLB]{54}$/.test(initialState)) return;
  const safeMoves = movesNotation.trim().slice(0, 200);
  if (!safeMoves || moveCount < 1 || moveCount > 60) return;

  const solveId = `solve_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const solvePath = `users/${user.uid}/solves/${solveId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'solves', solveId), {
      uid: user.uid,
      initialState,
      movesNotation: safeMoves,
      moveCount,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', user.uid), {
      solvesCount: Math.min(100000, currentSolvesCount + 1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, solvePath);
  }
}

export function subscribeRecentSolves(
  user: User,
  onUpdate: (items: SavedSolveDoc[]) => void
): () => void {
  const path = `users/${user.uid}/solves`;
  const q = query(
    collection(db, 'users', user.uid, 'solves'),
    where('uid', '==', user.uid),
    orderBy('createdAt', 'desc'),
    limit(8)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedSolveDoc[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid),
          initialState: String(data.initialState),
          movesNotation: String(data.movesNotation),
          moveCount: Number(data.moveCount) || 0,
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
