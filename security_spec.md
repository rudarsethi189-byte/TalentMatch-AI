# TalentMatch AI — Firestore & File Storage Security Specification

## 1. Data Invariants
1. **User Profile (`/users/{userId}`):**
   - Readable (`get`) only by the authenticated owner (`request.auth.uid == userId`). Collection-wide `list` is forbidden.
   - Creation requires `request.auth != null`, `request.auth.token.email_verified == true`, `uid == request.auth.uid == userId`, `email == request.auth.token.email`, `role in ['student', 'recruiter']`, and server-enforced timestamps (`createdAt == request.time`, `updatedAt == request.time`).
   - `role`, `uid`, `email`, and `createdAt` are immutable; client-side deletion is forbidden.
2. **Student Resumes (`/users/{userId}/studentResumes/{resumeId}`):**
   - Strictly accessible only when `request.auth.uid == userId`, `email_verified == true`, and the parent `/users/{userId}` role is `'student'`.
   - `ownerUid` must equal `request.auth.uid` on create and remain immutable on update.
   - Stores metadata, extracted text (`<= 150,000` chars), detected skills array (`<= 150` items), and a `storageFileId` reference to the authenticated backend PDF store (never raw base64 PDF blobs).
   - `createdAt` is immutable (`== request.time` on create); `updatedAt == request.time` on create/update.
3. **Student Analyses & Roadmaps (`/users/{userId}/studentAnalyses/{analysisId}`):**
   - Strictly accessible only when `request.auth.uid == userId`, `email_verified == true`, and parent `/users/{userId}` role is `'student'`.
   - `ownerUid == request.auth.uid` (immutable). Scores are constrained to `0..100`.
   - On `update`, only `roadmapChecklist` and `updatedAt` may change, preventing score tampering after creation.
4. **Recruiter Screening Sessions (`/users/{userId}/recruiterSessions/{sessionId}`):**
   - Strictly accessible only when `request.auth.uid == userId`, `email_verified == true`, and parent `/users/{userId}` role is `'recruiter'`.
   - `ownerUid == request.auth.uid` (immutable). Stores JD, JD skills, aggregate session stats (`candidateCount`, `topScore`, `averageScore`).
5. **Recruiter Candidate Results (`/users/{userId}/recruiterSessions/{sessionId}/candidates/{candidateId}`):**
   - Strictly accessible only when `request.auth.uid == userId`, `email_verified == true`, and parent `/users/{userId}` role is `'recruiter'`.
   - On `create`, `existsAfter(/databases/$(database)/documents/users/$(userId)/recruiterSessions/$(sessionId))` guarantees atomic session-candidate consistency in batch writes without orphaned candidate records.
   - `sessionId` must match the parent path variable `{sessionId}` and `ownerUid == request.auth.uid`.
6. **Backend PDF File Storage (`/api/files/*`):**
   - Every upload, download, and deletion validates a Firebase ID token (`email_verified == true`) and resolves files strictly within `storage/resumes/<uid>/<fileId>.pdf` with UUID validation and `path.resolve` confinement. Cross-user file access is impossible.

## 2. Adversarial Payloads Tested Against Rules ("Dirty Dozen")
1. **Unauthenticated read:** `get /users/stu1/studentResumes/r1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Cross-user student resume read:** `list /users/stu1/studentResumes` authenticated as `stu2` -> `PERMISSION_DENIED`.
3. **Cross-user recruiter session read:** `get /users/rec1/recruiterSessions/s1` authenticated as `rec2` -> `PERMISSION_DENIED`.
4. **Cross-role privilege crossing (Student reading Recruiter path):** `list /users/stu1/recruiterSessions` authenticated as `stu1` (whose profile role is `'student'`) -> `PERMISSION_DENIED`.
5. **Cross-role privilege crossing (Recruiter writing Student path):** `create /users/rec1/studentResumes/r1` authenticated as `rec1` (whose profile role is `'recruiter'`) -> `PERMISSION_DENIED`.
6. **Owner UID spoofing on create:** `create /users/stu1/studentResumes/r1` with `ownerUid: 'stu2'` -> `PERMISSION_DENIED`.
7. **Shadow field injection:** `create /users/stu1/studentAnalyses/a1` with unexpected field `isVerified: true` -> `PERMISSION_DENIED`.
8. **Score tampering on update:** `update /users/stu1/studentAnalyses/a1` modifying `finalMatchScore` -> `PERMISSION_DENIED`.
9. **Orphaned candidate creation:** `create /users/rec1/recruiterSessions/nonexistent/candidates/c1` without parent session -> `PERMISSION_DENIED`.
10. **Path ID poisoning:** `create /users/stu1/studentResumes/invalid$id!` or `1500-char` ID -> `PERMISSION_DENIED`.
11. **Client-forged timestamp:** `create /users/rec1/recruiterSessions/s1` with backdated `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`.
12. **Unbounded array / oversized string exhaustion:** `create /users/stu1/studentResumes/r1` with `extractedText` > 150,000 chars or > 150 `detectedSkills` -> `PERMISSION_DENIED`.
