# ClassMate Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{uid}/...` must be readable and writable ONLY when `request.auth != null && request.auth.uid == uid`.
2. **Owner UID Binding**: Every subcollection document (`classes`, `subjects`, `schedules`, `tasks`, `notes`, `events`, `settings`, `history`, `attachments`, `syncMetadata`) MUST contain `ownerUid == request.auth.uid` on create and keep `ownerUid` immutable on update.
3. **Path Variable Hardening**: Every `{uid}`, `{classId}`, `{subjectId}`, `{scheduleId}`, `{taskId}`, `{noteId}`, `{eventId}`, `{settingId}`, `{historyId}`, `{attachmentId}`, `{metadataId}` must pass `isValidId(...)` (`^[a-zA-Z0-9_\\-]+$`, length 1..128).
4. **Strict Keys & No Ghost Fields**: Every `create` verifies `keys().hasAll(...)` and `keys().hasOnly(...)`; every `update` verifies `affectedKeys().hasOnly(...)` and runs `isValid[Entity](incoming())`.
5. **Temporal Integrity**: `serverCreatedAt == request.time` on create and immutable on update; `serverUpdatedAt == request.time` on both create and update.
6. **Bounded Strings & Arrays**: Every string enforces `.size()` limits; arrays (`attachmentIds`, `imageIds`, `classes`) enforce `.size() <= 20` (or `<= 30`).

## 2. Dirty Dozen Attack Payloads (All Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/userA/tasks/task1`.
2. Cross-user read of `/users/userA/notes/note1` by `userB`.
3. Cross-user list query on `/users/userA/schedules` by `userB`.
4. Identity spoofing on create: `userB` creating `/users/userB/tasks/task1` with `ownerUid: "userA"`.
5. Ghost field injection ("Shadow Update"): updating a task with `{ title: "New", isAdmin: true }`.
6. Oversized ID poisoning: `taskId` with 200+ characters or invalid characters (`../etc/passwd`).
7. Server timestamp spoofing: creating a note with `serverCreatedAt: "2020-01-01"`.
8. Immutable field tampering: updating a schedule's `ownerUid` or `serverCreatedAt`.
9. Invalid enum injection: setting task `status: "hacked"` instead of `todo|in_progress|done`.
10. Unbounded string / DoW attack: creating a note with `content` > 40,000 chars or `title` > 200 chars.
11. Unbounded array attack: setting `attachmentIds` with > 20 items.
12. Root wildcard read/write attempt on `/arbitraryCollection/doc1`.
