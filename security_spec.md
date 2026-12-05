# Firestore Security Specification — Full-Cloud Multi-School e-Rapor

## 1. Data Invariants
1. **Unique NPSN Primary Key**: Every school license (`/schoolLicenses/{npsn}`), school profile (`/schoolProfiles/{npsn}`), and workspace subcollection (`/schoolProfiles/{npsn}/workspace/{docKey}`) is strictly scoped to a valid normalized `npsn` (`^[a-zA-Z0-9_-]{4,32}$`).
2. **Master Gate Relational Integrity**: A workspace document under `/schoolProfiles/{npsn}/workspace/{docKey}` CANNOT be read or written unless its parent `/schoolProfiles/{npsn}` exists and `data.npsn == npsn`.
3. **Zero Public Collection Enumeration**: `allow list` is restricted strictly to verified Super Admin (`isAdmin()`) across `schoolLicenses`, `licenseSubmissions`, `schoolProfiles`, `schoolProfiles/{npsn}/workspace`, `schoolAccountIndex`, and `admins`.
4. **License Privilege Separation**: Non-admin clients may NEVER set `status == 'ACTIVE'`, `activatedAt`, `expiresAt`, or `activatedBy` on `/schoolLicenses/{npsn}`.
5. **PII Isolation**: `/licenseSubmissions/{npsn}` (operator WhatsApp numbers and DANA transfer proofs) is readable and deletable strictly by `isAdmin()`.
6. **Cross-School Account Hijack Prevention**: Non-admin updates to `/schoolAccountIndex/{lookupKey}` must preserve `request.resource.data.npsn == resource.data.npsn`.
7. **Strict Workspace Schema & Array Bounds**: Every workspace doc must declare exact keys for its `docType` (`master`, `cptp`, `students`, `grades`, `wali`, `attendance`), matching `docKey`, immutable `npsn`/`docKey`/`docType` on update, valid ISO timestamp, and bounded array lengths.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Self-activation attack: Non-admin writing `{ status: "ACTIVE", expiresAt: "2027-01-01T00:00:00.000Z" }` to `/schoolLicenses/59956259`.
2. Email spoof attack: Authenticated user with `email == "indro687@gmail.com"` and `email_verified == false` listing `/schoolLicenses`.
3. PII read attack: Non-admin `get` or `list` on `/licenseSubmissions/59956259`.
4. Orphaned workspace write: Writing `/schoolProfiles/99999999/workspace/master` when `/schoolProfiles/99999999` does not exist.
5. Cross-NPSN workspace poisoning: Writing `{ npsn: "11111111", docKey: "master", docType: "master", ... }` to `/schoolProfiles/59956259/workspace/master`.
6. Ghost / shadow field injection: Adding `isAdmin: true` to `/schoolProfiles/59956259/workspace/master`.
7. DocType mutation attack: Updating `/schoolProfiles/59956259/workspace/master` to change `docType` from `"master"` to `"grades"`.
8. Unauthorized list enumeration: Non-admin calling `list` on `/schoolProfiles/59956259/workspace`.
9. Cross-school account hijack: Updating `/schoolAccountIndex/<64-hex>` owned by `npsn: "59956259"` to `npsn: "88888888"`.
10. ID poisoning attack: Creating `/schoolProfiles/59956259/workspace/../../admin` or a 200-char docKey.
11. Resource exhaustion (DoW): Writing > 2000 items into `grades__kls-1` or > 650KB proof image into `/licenseSubmissions/59956259`.
12. Non-admin destructive delete: Non-admin calling `delete` on `/schoolProfiles/59956259` or `/schoolProfiles/59956259/workspace/master`.
