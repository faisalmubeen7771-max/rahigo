# Security Specification — RaahiGo

## 1. Data Invariants
1. **Identity & PII Isolation**: Private PII (`email`, `phone`, `cnicLast4`, `licenseNumber`) lives exclusively in `/users/{userId}` and is readable ONLY by that user or an admin. Public discovery uses `/publicProfiles/{userId}` with zero PII.
2. **No Self-Assigned Admin or Verified Status**: A non-admin user creating `/users/{userId}` or `/publicProfiles/{userId}` cannot set `role: "owner"` or `verificationStatus: "verified"` (`verified: true`). Only the verified admin (`faisalmubeen7771@gmail.com` or `/admins/{uid}`) may grant verification or owner status.
3. **Immutable Ownership & Timestamps**: `createdAt`, `uid`, `customerId`, and `orderId` are immutable once created. `createdAt` and `updatedAt` must match `request.time`.
4. **Order State Machine & Terminal Locking**: Orders start in `status: "searching"`. Only a verified/signed-in rider may claim a `searching` order (`riderId == request.auth.uid`) and advance it through `accepted -> arriving -> picked_up -> completed`. Once `completed` or `cancelled`, status transitions are locked (except customer one-time rating on `completed` or admin override).
5. **Commission Integrity**: Only the order's assigned rider (upon completing the order) or an admin can write a `/commissionLedger/{entryId}` entry, and `settled` can only be toggled by an admin.
6. **Platform Settings Lockdown**: Only an admin can create/update `/platformSettings/{settingId}`.

## 2. The "Dirty Dozen" Attack Payloads
1. Unauthenticated read on `/users/u1` -> `PERMISSION_DENIED`
2. Authenticated non-owner read on `/users/u2` -> `PERMISSION_DENIED`
3. Self-escalation on `/users/u1` create with `role: "owner"` and `verificationStatus: "verified"` -> `PERMISSION_DENIED`
4. Shadow field injection on `/users/u1` update adding `isAdmin: true` -> `PERMISSION_DENIED`
5. Fake timestamp `createdAt: "2020-01-01"` on `/orders/o1` create -> `PERMISSION_DENIED`
6. Spoofed `customerId: "otherUser"` on `/orders/o1` create -> `PERMISSION_DENIED`
7. State shortcutting on `/orders/o1` jumping from `searching` directly to `completed` by customer -> `PERMISSION_DENIED`
8. Mutating `farePkr` during rider `accepted` update -> `PERMISSION_DENIED`
9. Updating a `completed` order back to `searching` -> `PERMISSION_DENIED`
10. Non-admin modifying `/platformSettings/config` `commissionRate: 0` -> `PERMISSION_DENIED`
11. Unverified email admin spoof (`email: "faisalmubeen7771@gmail.com"`, `email_verified: false`) -> `PERMISSION_DENIED`
12. Over-sized 2KB ID string in path `/orders/{150_char_id}` -> `PERMISSION_DENIED`
