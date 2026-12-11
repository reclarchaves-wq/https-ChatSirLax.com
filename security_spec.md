# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. Every document under `/users/{userId}` MUST have `uid == request.auth.uid == userId`, verified email (`request.auth.token.email_verified == true`), and server timestamps (`createdAt == request.time` on create, `updatedAt == request.time`).
2. A student profile (`StudentProfile`) contains PII (`email`, `schoolName`) and MUST ONLY be read, listed, created, or updated by its exact owner (`request.auth.uid == userId`). Blanket signed-in reads are strictly forbidden.
3. Every chat memory document under `/users/{userId}/messages/{messageId}` MUST pass the Master Gate verifying `/users/{userId}` exists and belongs to `request.auth.uid`, and MUST have `uid == request.auth.uid`, valid `sender` (`'user' | 'bot'`), bounded `text` (1..8000 chars), and `createdAt == request.time`.
4. Every distress alert document under `/distressAlerts/{alertId}` MUST be created only by a verified signed-in user with `uid == request.auth.uid`, initial `status == 'new'`, no founder-only fields (`founderNotes`, `resolvedBy`) on creation, bounded text lengths, and server timestamps (`createdAt == request.time && updatedAt == request.time`).
5. Read/list access to `/distressAlerts/{alertId}` is strictly restricted to the verified Founder Admin (`reclarchaves@gmail.com` with `email_verified == true`) OR the alert's own creator (`resource.data.uid == request.auth.uid`). Other students can never list or inspect another learner's distress chat.
6. Only the verified Founder Admin can update `status`, `founderNotes`, or `resolvedBy`. Student owners may only supplement `contactHint` or `locationHint` while `status` is non-terminal (`'new'` or `'in-progress'`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated read of `/users/userA` or `/distressAlerts/a1`**: `auth = null` -> DENIED.
2. **Cross-user PII snooping**: `userB` attempts `get(/users/userA)` or `get(/distressAlerts/alertOwnedByUserA)` -> DENIED.
3. **Blanket collection list**: `userB` attempts `list(/users)` or `list(/distressAlerts)` without `uid == userB` -> DENIED.
4. **Unverified email spoofing**: User with email `reclarchaves@gmail.com` and `email_verified = false` attempts `list(/distressAlerts)` -> DENIED.
5. **Identity spoofing**: `userB` attempts `setDoc(/distressAlerts/a1, { uid: 'userA', ... })` -> DENIED.
6. **Ghost / privilege escalation field**: `userA` sends `{ ..., isAdmin: true, founderNotes: 'approved' }` on create -> DENIED by `hasOnly`.
7. **State shortcutting on create**: `userA` creates distress alert with `status: 'resolved'` -> DENIED (`status == 'new'` required).
8. **Forged client timestamp**: `userA` sends `createdAt: Timestamp(2020-01-01)` -> DENIED (`createdAt == request.time`).
9. **Mutating immutable fields on update**: Student or founder attempts to alter `uid`, `messageText`, `category`, or `createdAt` -> DENIED.
10. **Student modifying founder outreach notes**: `userA` updates `founderNotes` or `status: 'resolved'` on `/distressAlerts/a1` -> DENIED (`affectedKeys().hasOnly(['contactHint', 'locationHint', 'updatedAt'])`).
11. **Terminal state edit by student**: `userA` attempts to edit `locationHint` after founder marked alert `'resolved'` -> DENIED.
12. **Oversized ID or text poisoning**: `userA` writes `/distressAlerts/<200-char-id>` or `messageText` of 10,000 chars -> DENIED (`isValidId` and `messageText.size() <= 4000`).
