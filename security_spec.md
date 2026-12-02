# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}` and are readable only by `request.auth.uid == userId` or verified platform admins.
2. **No Self-Assigned Roles**: Users cannot create or mutate `role`, `isAdmin`, or `/admins/{uid}` documents on their own client requests.
3. **Manual Entry State Guard**: Ordinary users creating a `/masterHadiths/{hadithId}` document may only submit `personal_draft`, `personal_published`, `institutional_pending_review`, or `central_pending_review`—never `central_verified` or `publicationScope == 'central_public'`.
4. **Admin-Only Imports & Central Collections**: Only verified platform admins may create/update `/collections/{id}`, `/importBatches/{id}`, or publish central verified records.
5. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` (`== request.time`) cannot be mutated after creation; `updatedAt` must equal `request.time`.
6. **Tenant Isolation**: `/documents/{docId}` and `/generatedResources/{id}` require `ownerId == request.auth.uid` on both `get` and `list` (`resource.data.ownerId == request.auth.uid`) so cross-tenant reads are rejected at the rule layer.
7. **Immutable Audit Logs**: `/auditLogs/{logId}` supports `create` only (verified `actorId == request.auth.uid`, `createdAt == request.time`) and forbids `update` and `delete`.
8. **Exam Answer Key Isolation**: Official and timed assessment answer keys (`AssessmentQuestionPrivate`) NEVER reside in client-readable Firestore collections; `/assessments/{id}` holds public metadata only.
9. **Attempt Ownership & Score Integrity**: Learners can create `/assessmentAttemptSummaries/{id}` only with `userId == request.auth.uid`, `status == 'in_progress'`, `totalScore == 0`, and cannot self-promote `totalScore` or `status` to `'graded'` from client writes.
10. **Spaced Repetition & Notification Privacy**: `/flashcardProgress/{id}`, `/lessonProgress/{id}`, `/learningActivities/{id}`, `/notifications/{id}`, and `/notificationPreferences/{userId}` enforce `userId == request.auth.uid` on both `get` and `list`.

## 2. Dirty Dozen+ Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/user_1`.
2. Non-owner authenticated read of `/users/other_user` (PII Blanket Test).
3. Email spoofing where `request.auth.token.email == 'shoffice23@gmail.com'` but `email_verified == false`.
4. Self-privilege escalation writing `/admins/{uid}` as a regular user.
5. Shadow field injection on `/masterHadiths/mh1` adding unknown key `extraAdminFlag: true`.
6. State shortcutting on `/masterHadiths/mh1` setting `workflowState: 'central_verified'` as a student/teacher.
7. Oversized ID poisoning (`1500` chars) on `/documents/{invalidLongId}`.
8. Mutating immutable `ownerId` on `/documents/doc1` during `update`.
9. Spoofed client timestamp `createdAt` not equal to `request.time`.
10. Cross-tenant `list` query on `/documents` without matching `ownerId`.
11. Regular user attempting to create `/importBatches/batch1`.
12. Deleting or updating an `/auditLogs/log1` entry.
13. Student forging `/assessmentAttemptSummaries/att1` with `status: 'graded'` and `totalScore: 100`.
14. Student reading `/notifications` belonging to another learner (`userId != request.auth.uid`).
15. Non-teacher student assigning themselves `role: 'teacher'` in `/classMemberships/{id}`.
