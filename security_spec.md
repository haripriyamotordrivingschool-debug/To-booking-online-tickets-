# Movie Pay Security Specification (Owner Admin, Commission & Bank Payout)

## 1. Data Invariants

1. **Single Verified App Owner (`isOwnerAdmin()`)**: Only a user with `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'haripriyamotordrivingschool@gmail.com'` holds owner-admin rights.
2. **Private Bank Payout Isolation (`/ownerPrivate/payoutBank`)**: Financial PII (`accountHolderName`, `bankName`, `accountNumber`, `ifscCode`, `accountType`, `branchName`, `payoutUpiId`) is strictly isolated in `/ownerPrivate/payoutBank`. Non-owners and unverified accounts are denied `get`, `list`, `create`, `update`, and `delete`.
3. **Public Non-PII Pricing Config (`/appConfig/pricing`)**: Only non-PII booking fee configuration (`commissionRatePct` 0–25, `feePerSeatInr` 0–100) is readable by checkout clients (`allow get` only; `allow list: if false`). Writes are restricted to `isOwnerAdmin()`.
4. **Customer Bookings (`/bookings/{bookingId}`)**:
   - Verified customers can create and read/list only their own bookings (`ownerId == request.auth.uid`).
   - Verified app owner can read/list all bookings across users for commission reconciliation.
   - Only the verified app owner can update `payoutStatus` (`pending` | `settled`) and `updatedAt` via an action-based update branch; all financial and ticket fields remain immutable.
   - Optional commission snapshot fields (`commissionRatePct`, `commissionInr`, `baseFeeInr`, `payoutStatus`) preserve backward compatibility with existing records.
5. **Existing Collections Preserved**: `/movies/{movieId}`, `/deals/{dealId}`, and `/users/{userId}/meta/{docId}` keep strict owner-scoping, with read/admin oversight granted to `isOwnerAdmin()`.
6. **Temporal & Structural Integrity**: All `createdAt`/`updatedAt` timestamps must equal `request.time`; `ownerId` and `createdAt` are immutable; all document IDs match `^[a-zA-Z0-9_\-]+$` (≤128 chars); all strings and arrays enforce strict size bounds and allowlists.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target | Attack Vector | Expected Result |
|---|--------|---------------|-----------------|
| 1 | `/ownerPrivate/payoutBank` | Non-owner authenticated user calls `get` | PERMISSION_DENIED |
| 2 | `/ownerPrivate/payoutBank` | Spoofed email (`email == owner`, `email_verified == false`) calls `get`/`create` | PERMISSION_DENIED |
| 3 | `/ownerPrivate/payoutBank` | Owner writes invalid IFSC (`"BADIFSC"`) or short account number (`"12345"`) | PERMISSION_DENIED |
| 4 | `/ownerPrivate/payoutBank` | Owner writes shadow field `isVerified: true` | PERMISSION_DENIED |
| 5 | `/ownerPrivate` | Any user attempts `list` query on `/ownerPrivate` | PERMISSION_DENIED |
| 6 | `/appConfig/pricing` | Regular customer attempts `update` setting `commissionRatePct: 0` | PERMISSION_DENIED |
| 7 | `/appConfig/pricing` | Owner writes `commissionRatePct: 80` or `feePerSeatInr: -10` | PERMISSION_DENIED |
| 8 | `/bookings` | Regular customer attempts `list` without `ownerId == request.auth.uid` | PERMISSION_DENIED |
| 9 | `/bookings/b1` | Regular customer attempts `update` changing `payoutStatus` to `'settled'` | PERMISSION_DENIED |
| 10 | `/bookings/b1` | Owner attempts `update` altering `ticketSubtotalInr` or `seatIds` | PERMISSION_DENIED |
| 11 | `/bookings/b1` | Customer creates booking with spoofed `ownerId` or client-forged `createdAt` | PERMISSION_DENIED |
| 12 | `/bookings/bad$id` | Customer creates booking with invalid characters in document ID | PERMISSION_DENIED |
