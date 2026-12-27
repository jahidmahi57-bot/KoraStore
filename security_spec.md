# NovaStore Firestore Security Specification

## 1. Data Invariants
1. Only the pre-authorized Owner Admin (`jahidmahi57@gmail.com` with `email_verified == true`) can create `/admins/{uid}` or perform administrative writes across `apps`, `categories`, `notifications`, `reports`, `activityLogs`, and `users`.
2. Public visitors may only `get` or `list` `/apps/{appId}` documents whose `status == 'published'`. Unpublished, draft, and pending listings are strictly restricted to the Owner Admin.
3. Every `apps` document must contain a valid Android `packageName` and a `googlePlayUrl` pointing strictly to `https://play.google.com/store/apps/details?id=...`. External APK URLs are forbidden.
4. User profiles (`/users/{userId}`) contain PII (`email`) and are readable only by the owning user or the Owner Admin. Public users cannot escalate `role` beyond `'user'` or modify `accountStatus` or `sessionEpoch`.
5. Reviews (`/reviews/{reviewId}`) must reference an existing published app, enforce `rating` integer/number in `[1, 5]`, bind `userId == request.auth.uid`, and require `email_verified == true`.
6. Favorites (`/favorites/{favoriteId}`) are strictly owner-scoped (`userId == request.auth.uid`).
7. Reports (`/reports/{reportId}`) can only be created with `status: 'open'` and `adminNote: ''`; only the Owner Admin can transition `status` or add `adminNote`.
8. Activity logs (`/activityLogs/{logId}`) are append-only by the Owner Admin and cannot be updated or deleted from clients.
9. All timestamps (`createdAt`, `updatedAt`) are enforced against `request.time`.

## 2. The "Dirty Dozen" Payloads (Attack Scenarios)
1. **Self-Admin Promotion (users create)**: Regular user creates `/users/u1` with `{ role: "owner", accountStatus: "active" }`. -> `PERMISSION_DENIED`.
2. **Unauthorized Admin Record (admins create)**: Non-owner user attempts to create `/admins/u1` with `{ email: "attacker@example.com", role: "owner" }`. -> `PERMISSION_DENIED`.
3. **Spoofed Unverified Email (admins create)**: Caller with `email: "jahidmahi57@gmail.com"` and `email_verified: false`. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection (apps create)**: Admin creates app with extra unapproved key `{ apkDownloadUrl: "https://evil.com/a.apk" }`. -> `PERMISSION_DENIED`.
5. **External APK URL (apps create)**: Admin creates app with `googlePlayUrl: "https://example.com/file.apk"`. -> `PERMISSION_DENIED`.
6. **Public Draft Listing Read (apps list)**: Unauthenticated user queries `/apps` without filtering `status == 'published'`. -> `PERMISSION_DENIED`.
7. **Cross-User PII Read (users get)**: User A attempts `get(/users/userB)`. -> `PERMISSION_DENIED`.
8. **Review Rating Poisoning (reviews create)**: User submits review with `rating: 99` or `rating: 0`. -> `PERMISSION_DENIED`.
9. **Review Identity Spoofing (reviews create)**: User A submits review with `userId: "userB"`. -> `PERMISSION_DENIED`.
10. **Favorite Cross-User Leak (favorites list)**: User A queries `/favorites` where `userId == "userB"`. -> `PERMISSION_DENIED`.
11. **Report State Shortcutting (reports create)**: User creates report with `status: "resolved"`. -> `PERMISSION_DENIED`.
12. **Activity Log Tampering (activityLogs update/delete)**: Even admin attempts to mutate or delete an existing audit log entry. -> `PERMISSION_DENIED`.

## 3. Verification Runner
See `/firestore.rules.test.ts` for automated emulator/rules contract tests covering all 12 scenarios.
