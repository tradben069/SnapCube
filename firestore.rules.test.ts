/**
 * Security Rules Specification Verification Suite (Dirty Dozen Payloads)
 * Maps each adversarial payload from security_spec.md to its expected PERMISSION_DENIED gate.
 */
export interface AdversarialPayloadCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: AdversarialPayloadCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Profile Read',
    operation: 'get',
    path: '/users/alice',
    auth: null,
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isSignedIn()',
  },
  {
    id: 2,
    name: 'Cross-User Profile Read',
    operation: 'get',
    path: '/users/alice',
    auth: { uid: 'bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId)',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: false },
    payload: { uid: 'alice', displayName: 'Alice', language: 'fr', theme: 'dark', solvesCount: 0 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedUser()',
  },
  {
    id: 4,
    name: 'UID Spoofing on Create',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'bob', displayName: 'Alice', language: 'fr', theme: 'dark', solvesCount: 0 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.uid == request.auth.uid && data.uid == userId',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field on Create',
    operation: 'create',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', displayName: 'Alice', language: 'fr', theme: 'dark', solvesCount: 0, isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.keys().hasOnly(...)',
  },
  {
    id: 6,
    name: 'Immutable createdAt Tampering',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == existing().createdAt',
  },
  {
    id: 7,
    name: 'Client Forged Timestamp',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().updatedAt == request.time',
  },
  {
    id: 8,
    name: 'Invalid Language Injection',
    operation: 'update',
    path: '/users/alice',
    auth: { uid: 'alice', email_verified: true },
    payload: { language: 'zz-invalid-payload' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidLanguage(data.language)',
  },
  {
    id: 9,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: '/users/alice/solves/invalid$id!with*chars',
    auth: { uid: 'alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(solveId)',
  },
  {
    id: 10,
    name: 'Orphan Solve Subcollection Write',
    operation: 'create',
    path: '/users/alice/solves/solve_1',
    auth: { uid: 'alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/databases/$(database)/documents/users/$(userId))',
  },
  {
    id: 11,
    name: 'Malformed Cube State Payload',
    operation: 'create',
    path: '/users/alice/solves/solve_1',
    auth: { uid: 'alice', email_verified: true },
    payload: { uid: 'alice', initialState: 'NOT_A_CUBE', movesNotation: 'R U', moveCount: 2 },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.initialState.matches("^[URFDLB]{54}$")',
  },
  {
    id: 12,
    name: 'Cross-User List Scraping',
    operation: 'list',
    path: '/users/alice/solves',
    auth: { uid: 'bob', email_verified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isOwner(userId) && resource.data.uid == request.auth.uid',
  },
];
