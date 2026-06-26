# HIDI Security Rules Specification (Phase 0)

This document contains security rules invariants, test conditions, audit specifications, and payload-first test mappings to safeguard the HIDI portal's Firestore backend.

## 1. Core Data Invariants

1. **User Profiles Integrity**:
   - A user profile must reside exactly at `users/{userId}` where `{userId}` is the exact authenticated `request.auth.uid`.
   - Users cannot edit their own `email` or `uid` once created.
   - Profile documents must contain a valid `role` enum belonging strictly to `["seeker", "earner"]`.

2. **Seeker Tracker Submissions**:
   - No seeker track document can be added or updated without a valid `userId` reference matching `request.auth.uid`.
   - The document ID size must be validated to prevent Denial-of-Wallet attacks.
   - Scores must be strictly restricted to values between 1 and 5.

3. **Blueprint Templates**:
   - Only validated experts with the `earner` role are permitted to create or update Blueprint templates.
   - Users cannot edit someone else's blueprints.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following payloads represent specific unauthorized mutations designed to breach integrity. Our security rules must reject each of these with `PERMISSION_DENIED`:

### P1: Identity Spoofing (UserProfile)
An attacker tries to create a user profile document with random UID or modify another user's profile.
- **Payload**: `{ "email": "victim@example.com", "role": "earner", "uid": "victim_uid" }`
- **Target**: `/users/attacker_uid` (UID mismatch) or `/users/victim_uid`

### P2: Role Spoofing on Onboarding Form
An attacker sets an unrecognized role value like "administrator" inside user profiles.
- **Payload**: `{ "email": "attacker@example.com", "role": "admin", "uid": "attacker_uid" }`
- **Target**: `/users/attacker_uid`

### P3: Self-Assigned Seeker Trace Owner
An attacker attempts to insert a record into the global tracker while spoofing the `userId` field to a different user.
- **Payload**: `{ "id": "S-123", "name": "Fake Name", "origin": "India", "destination": "UK", "bookingType": "CV Analysis", "userId": "victim_uid" }`
- **Target**: `/seekers/S-123`

### P4: Value Poisoning (Review Overlimit)
An earner attempts to review their tracker and inject an extremely high score value to inflate records.
- **Payload**: `{ "id": "S-123", "name": "Test", "origin": "India", "destination": "UK", "bookingType": "Mock", "reviewScore": 100, "userId": "attacker_uid" }`
- **Target**: `/seekers/S-123`

### P5: Junk String Injection (ID Poisoning)
An attacker injects an incredibly long document ID containing 2,000 characters to bloat database indexes.
- **Payload**: `{ "id": "extremely_long_id_...", "name": "Test", "origin": "India", "destination": "UK", "bookingType": "Mock", "userId": "attacker_uid" }`
- **Target**: `/seekers/very_long_id`

### P6: Unauthorized Blueprint Creation (Seeker tries to act as Earner)
A candidate with a `seeker` role attempts to upload a customized professional blueprint template.
- **Payload**: `{ "id": "B-99", "name": "Injected Blueprint", "downloads": 0, "userId": "seeker_uid" }`
- **Target**: `/blueprints/B-99`

### P7: Ghost Field Addition (Shadow Update)
An attacker attempts to write unverified/ghost metadata fields like `"isVerifiedByGoogle": true` to a blueprint.
- **Payload**: `{ "id": "B-01", "name": "L6 PM Blueprint", "downloads": 42, "quality": "Verified", "category": "Product", "userId": "attacker_uid", "isVerifiedByGoogle": true }`
- **Target**: `/blueprints/B-01`

### P8: Rating Manipulation on Another's Blueprint
An attacker tries to decrement another user's blueprint download count or update another earner's blueprint category.
- **Payload**: `{ "id": "B-02", "name": "Google Staff CV Layout", "downloads": -10, "userId": "earner_2_uid" }`
- **Target**: `/blueprints/B-02`

### P9: Missing Required Fields in Seeker Trace
An attacker submits a track trace without mandatory fields (e.g., missing `bookingType`).
- **Payload**: `{ "id": "S-99", "name": "Test Name", "userId": "attacker_uid" }`
- **Target**: `/seekers/S-99`

### P10: Path Traversal String Injection
An attacker utilizes sub-folder path patterns or invalid characters inside document IDs to bypass query checks.
- **Payload**: `{ "id": "S-../../path", "name": "Broken Track", "userId": "attacker_uid" }`
- **Target**: `/seekers/S-../`

### P11: Timestamp Forgery (Client-defined Creation Tstamp)
The client provides a payload with a forged time value from the past/future.
- **Payload**: `{ "id": "S-123", "name": "Test", "userId": "attacker_uid", "createdAt": "2020-01-01T00:00:00Z" }`
- **Target**: `/seekers/S-123`

### P12: Database Privilege Escalation (PII Read Leak)
An attacker attempts to perform a query to retrieve other private user profile emails using a blanket query.
- **Query / Target**: `/users` (get without ID specific check)

---

## 3. Test Runner Design (`firestore.rules.test.ts`)

A simulated test suite template of rules-unit-testing to verify each condition:

```typescript
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { setDoc, getDoc, doc } from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "gen-lang-client-0591527738",
    firestore: {
      host: "localhost",
      port: 8080,
    }
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe('HIDI Security Rules Tests', () => {
  it('P1: Refuses Identity Spoofing (UserProfile UID mismatch)', async () => {
    const context = testEnv.authenticatedContext('attacker_uid');
    const db = context.firestore();
    
    // Attacker tries to write into victim_uid profile
    await expect(
      setDoc(doc(db, 'users/victim_uid'), {
        email: "victim@example.com",
        role: "earner",
        uid: "victim_uid"
      })
    ).rejects.toThrow();
  });

  it('P2: Refuses invalid role enums in profile', async () => {
    const context = testEnv.authenticatedContext('attacker_uid');
    const db = context.firestore();
    
    await expect(
      setDoc(doc(db, 'users/attacker_uid'), {
        email: "attacker@example.com",
        role: "admin",
        uid: "attacker_uid"
      })
    ).rejects.toThrow();
  });

  it('P3: Refuses mismatched seeker owner ID (userId mismatch)', async () => {
    const context = testEnv.authenticatedContext('attacker_uid');
    const db = context.firestore();
    
    await expect(
      setDoc(doc(db, 'seekers/S-123'), {
        id: "S-123",
        name: "Dev Patel",
        origin: "India",
        destination: "UK",
        bookingType: "Mock Screening",
        userId: "victim_uid"
      })
    ).rejects.toThrow();
  });
});
```
