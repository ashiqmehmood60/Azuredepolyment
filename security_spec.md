# Security Specification & Red Team Audit

## 1. Data Invariants
1. A user document `/users/{userId}` can only be read, created, or updated by the verified owner (`request.auth.uid == userId` and `email_verified == true`), and `ownerId` is immutable.
2. An expense document `/users/{userId}/expenses/{expenseId}` cannot exist without an existing parent `/users/{userId}` document belonging to the same authenticated user (`Master Gate`).
3. Every monetary amount (`amount`, `monthlyBudget`, `limitAmount`) must be strictly positive (`> 0`) and bounded (`<= 10000000`).
4. Every string field and document ID path variable enforces strict length bounds and regex validation to prevent ID poisoning or Denial-of-Wallet attacks.
5. All `createdAt` and `updatedAt` timestamps must match `request.time`, and `createdAt` + `ownerId` are immutable on updates.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Read (`GET /users/victimUid/expenses/exp1`)**: Signed in as `attackerUid`. Expected: `PERMISSION_DENIED`.
2. **Cross-User List (`LIST /users/victimUid/expenses`)**: Signed in as `attackerUid`. Expected: `PERMISSION_DENIED`.
3. **Owner Spoofing on Create**: `POST /users/attackerUid/expenses/exp1` with `ownerId: "victimUid"`. Expected: `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Create/update expense with extra `{ isAdmin: true }` or `{ verified: true }`. Expected: `PERMISSION_DENIED` (`hasOnly()` gate).
5. **Unverified Email Bypass**: Authenticated user with `email_verified: false` attempting write. Expected: `PERMISSION_DENIED`.
6. **Negative / Zero Amount Injection**: Expense with `amount: -500` or `amount: 0`. Expected: `PERMISSION_DENIED`.
7. **NaN / String Type Poisoning**: Update `amount` to `"100"` or `limitAmount` to `true`. Expected: `PERMISSION_DENIED` (`isValidExpense` / `isValidCategoryBudget`).
8. **ID Poisoning**: Document ID `expenseId` with 500 characters or `$bad/id`. Expected: `PERMISSION_DENIED` (`isValidId()`).
9. **Oversized String Payload**: `title` > 120 chars or `notes` > 300 chars. Expected: `PERMISSION_DENIED`.
10. **Invalid Category Enum**: `category: "CryptoGambling"`. Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery / Mutation**: Update `createdAt` or spoof `updatedAt` to a client timestamp in the past. Expected: `PERMISSION_DENIED`.
12. **Orphaned Subcollection Write**: Create expense under `/users/{uid}/expenses/{id}` when parent `/users/{uid}` does not exist. Expected: `PERMISSION_DENIED` (Master Gate `exists()`/`get()` check).
