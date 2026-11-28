import { initializeApp } from 'firebase/app';
import {
  deleteUser,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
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

export type AuthErrorCode = 'cancelled' | 'network' | 'unknown';

export function classifyAuthError(error: unknown): AuthErrorCode {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    code === 'auth/user-cancelled'
  ) {
    return 'cancelled';
  }
  if (code === 'auth/network-request-failed' || code === 'auth/timeout') {
    return 'network';
  }
  return 'unknown';
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

/**
 * Google Play compliant permanent account deletion:
 * 1) Deletes all subcollection solve records (while /users/{uid} still exists per firestore.rules)
 * 2) Deletes the user profile document /users/{uid}
 * 3) Deletes the Firebase Auth account (re-authenticating via Google popup if required)
 */
export async function deleteUserAccount(user: User): Promise<void> {
  const uid = user.uid;
  const solvesPath = `users/${uid}/solves`;
  const userPath = `users/${uid}`;

  try {
    const solvesQuery = query(collection(db, 'users', uid, 'solves'), where('uid', '==', uid));
    const snap = await getDocs(solvesQuery);
    for (const d of snap.docs) {
      await deleteDoc(doc(db, 'users', uid, 'solves', d.id));
    }
  } catch (error) {
    // Continue even if profile/solves didn't exist yet
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('not-found') && !msg.includes('permission-denied')) {
      handleFirestoreError(error, OperationType.DELETE, solvesPath);
    }
  }

  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('not-found') && !msg.includes('permission-denied')) {
      handleFirestoreError(error, OperationType.DELETE, userPath);
    }
  }

  try {
    await deleteUser(user);
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';
    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider);
      await deleteUser(user);
      return;
    }
    throw error;
  }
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
