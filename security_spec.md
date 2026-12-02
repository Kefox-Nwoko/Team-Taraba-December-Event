# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Baseline:** Every unmatched path is denied (`allow read, write: if false`).
2. **Open Registration Without Firebase Auth + Synchronous Blocklist Enforcement:** Anyone can register and submit a contribution or RSVP directly to Firestore with their WhatsApp number unless that phone's SHA-256 hash is blocked in `/blockedRegistry/{phoneHash}` (`blocked == true`). Every `/contributions/{contributionId}` and `/rsvps/{rsvpId}` `create` atomically writes `/private/contact` with `phoneHash` and verifies `!isBlockedMemberHash(phoneHash)`.
3. **Passcode-Verified Admin Isolation (`isAdminBatchVerified`):**
   - `/adminConfig/organizer` (`allow read, delete: if false`) stores the SHA-256 `keyHash` of the admin write key set via the server-verified admin passcode flow (`ADMIN_PASSCODE` or one-time setup).
   - `/adminActions/latest` (`allow read, delete: if false`) validates `incoming().keyHash == adminConfig/organizer.keyHash` and `incoming().updatedAt == request.time`.
   - All admin mutations—blocking or unblocking phone numbers (`/blockedNumbers`, `/blockedRegistry`), hiding non-genuine guest entries (`visibility: 'blocked'`), updating cash payment statuses, deleting records, and managing the optional reference directory—must run atomically alongside `/adminActions/latest`.
4. **Menu Variety Caps, Cash Minimum & Schema Integrity:**
   - `school` (`1..120` chars) and `graduationClass` (`^(19[6-9][0-9]|20[0-2][0-9])$`) are required on all new `/contributions/{contributionId}` and `/rsvps/{rsvpId}` records.
   - `dishes` on `/contributions/{contributionId}` may contain at most 30 allowlisted dish names and zero unknown dishes.
   - `cashAmount` on `/contributions/{contributionId}` must be `>= 5000` (and `<= 10000000`) for cash contributions and `0` for food contributions.
   - `potluckMeta/menuCaps` strictly caps `riceVarieties.size() <= 3` and `soupVarieties.size() <= 6`.
   - `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
   - `authorUid`, `createdAt`, and `createdAtMs` are immutable after creation.
5. **PII Separation & No Bulk Contact Scraping:**
   - Public `/contributions/{contributionId}` and `/rsvps/{rsvpId}` documents contain zero phone numbers.
   - `list` queries are strictly denied (`allow list: if false`) on `/contributions/{id}/private`, `/rsvps/{id}/private`, `/blockedRegistry`, and `/memberRegistry`.
