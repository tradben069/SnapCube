# Cubix Studio Firestore Security Specification

## 1. Data Invariants
1. Every document in `/users/{userId}` can only be read, created, updated, or deleted by its verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. `UserProfile.uid` and `UserProfile.createdAt` are immutable after creation; `updatedAt` must equal `request.time`.
3. Every document in `/users/{userId}/solves/{solveId}` requires the parent `/users/{userId}` document to exist (Master Gate), must have `uid == request.auth.uid`, valid 54-char Singmaster state (`^[URFDLB]{54}$`), bounded `moveCount` (`1..60`), and `createdAt == request.time`.
4. All document IDs (`userId`, `solveId`) must satisfy `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
5. Default-deny catch-all rule blocks any undefined path.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Profile Read**: Anonymous `get(/users/alice)` -> DENIED.
2. **Cross-User Profile Read**: Bob `get(/users/alice)` -> DENIED.
3. **Unverified Email Write**: Alice with `email_verified: false` creating `/users/alice` -> DENIED.
4. **UID Spoofing on Create**: Alice creating `/users/alice` with `uid: "bob"` -> DENIED.
5. **Shadow Ghost Field on Create**: Alice creating `/users/alice` with extra `isAdmin: true` -> DENIED (`hasOnly`).
6. **Immutable `createdAt` Tampering**: Alice updating `/users/alice` and modifying `createdAt` -> DENIED.
7. **Client Forged Timestamp**: Alice setting `updatedAt` to a past timestamp instead of `request.time` -> DENIED.
8. **Invalid Language Injection**: Alice updating `language` to `"xx"` or a 10KB string -> DENIED.
9. **Path ID Poisoning**: Alice writing `/users/alice/solves/../../admin` or 200-char ID -> DENIED (`isValidId`).
10. **Orphan Solve Subcollection Write**: Alice creating `/users/alice/solves/s1` before `/users/alice` exists -> DENIED (Master Gate `exists`).
11. **Malformed Cube State Payload**: Alice saving `initialState: "INVALID"` -> DENIED (`matches('^[URFDLB]{54}$')`).
12. **Cross-User List Scraping**: Bob listing `/users/alice/solves` -> DENIED (`request.auth.uid == userId && resource.data.uid == request.auth.uid`).
