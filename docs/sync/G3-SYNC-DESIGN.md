# G3-SYNC: end-to-end encrypted household sync (design)

Status: **design for review** (Tier 2: security, personal data, storage/sync). Owner: Team 4 Sync
(thread "Build encrypted household sync"). Plan of record: KW160 in rev 4, Ben's decision 6 Dec 2026
"encrypted-only sync". Target: merged by Mon 14 Dec 2026.

## 1. What it does, and the one rule

Adults in a household see and update the same household plan (Team 3's `household-map` and
`household-marks` member slices) on all their devices.

**The rule:** household data leaves a browser only as ciphertext made in that browser, with keys
KeepWise never holds. The server stores ciphertext and the least metadata needed to deliver it.

Nothing else syncs: not first-phone answers, course progress, scam checker inputs, QR inputs or
any other member slice. Sync is opt-in. Without it, everything stays exactly as today (local-first).

## 2. Who and what

- **Household**: one shared encrypted record, up to **6 adults** and **12 devices**.
- **Adult**: a signed-in KeepWise account (Supabase auth, our `users` row). Children never join and
  have no accounts; they appear only as age bands inside the plan.
- **Device**: one browser profile on one device, with its own key pair. An adult can have several.
- Starting a household needs a current membership (library access). Joining needs only a signed-in
  account, so a relative does not have to pay.
- All adults are equal. There is no administrator role and no hidden view of another adult.

## 3. Keys (WebCrypto only, no new dependencies)

| Key | What | Where |
| --- | --- | --- |
| Device key pair | ECDH P-256 | Private key generated **non-extractable**, kept as a `CryptoKey` in IndexedDB on that device only. Public key (SPKI) sent to the server. |
| Household key `K` | AES-256-GCM, random, one per **epoch** | Never stored in the clear anywhere. Each active device holds `K` wrapped to its own public key (server copy). Unwrapped as non-extractable for daily use; unwrapped extractable only for the moment of approving a device or rotating. |
| Recovery code | 130 random bits shown once as 26 base32 characters (optional, printable) | Only on paper. The server holds `K` wrapped by a key derived from it (HKDF-SHA-256). |

**Wrapping `K` to a device:** ephemeral-static ECDH (fresh ephemeral P-256 pair per wrap) →
HKDF-SHA-256 (salt = random 32 bytes, info = `"keepwise-sync wrap v1" | household id | device id | epoch`)
→ AES-256-GCM over the raw 32 bytes of `K`. Stored as `{ v:1, epk, salt, iv, ct }`.

**Encrypting the record:** the plaintext is `{ v:1, map, marks }` (the two slices exactly as their
readers accept them), JSON, **padded to a fixed 24 KiB** so size reveals nothing about household
size. AES-256-GCM with a random 96-bit IV and additional data
`"keepwise-sync record v1" | household id | epoch | version`. A record that fails to decrypt, or
whose slices fail Team 3's strict readers, is rejected whole and never written locally.

## 4. Joining (no key ever travels in a link)

1. A member taps **Invite an adult**. Their device asks the server for an invite: a random 256-bit
   token, shown once as a link and QR code. The server stores only `SHA-256(token)`, expiry
   **24 hours**, single use. A member can cancel open invites.
2. The new adult opens the link, signs in, and their device makes its key pair and sends
   `{ token, publicKey }`. The device is now **pending**. It has no key and can read nothing.
3. Both screens show the same **safety code**: 20 digits (5 groups of 4) from
   `SHA-256("keepwise-sync safety v1" | household id | joiner public key)`. That is about 66 bits,
   too many to forge by grinding key pairs.
4. Any active member device shows **"Someone wants to join"** and asks them to check the code
   matches, in person or on a call they started themselves. Only on **Yes, it matches** does
   that device wrap `K` to the joiner's key and post it. A wrong or unchecked request is
   declined, and the pending device is deleted.

5. **Check digits (both directions).** The approval writes the new device into the encrypted roster
   (below) in the same transaction. The approver's screen then shows 8 digits from the household key's
   fingerprint; the joiner's device shows 8 digits from the key it received and uses nothing until the
   adult presses "They match". A server that wrapped a key of its own to the joiner cannot know the
   approver's digits, so a swapped key is caught (1 in 10⁸ chance of a blind guess).

A stolen or forwarded link alone gets nothing: it needs a member to approve, the join code stops a
compromised server from swapping in its own device key, and the check digits stop it from handing the
joiner a household key of its own. Adding your own second device follows the
same steps (approve it from your first device).

## 4a. Keys the server cannot swap (Codex review, PR 38)

- **Each device keeps the verified key** for the current epoch (non-extractable `CryptoKey` in IndexedDB)
  and its SHA-256 fingerprint. It never re-trusts the server's wrapped copy: before passing a key on (an
  approval) it checks the unwrapped bytes against its fingerprint.
- **Key links.** Every rotation stores `link_n = AES-GCM(K_(n-1), K_n)` (additional data: household,
  epoch). A device accepts epoch n only by opening the chain of links from the last key it verified. A
  server without an old key cannot make a valid link.
- **Encrypted roster.** The record holds the list of approved devices (id + public key). Rotation wraps the
  new key only to roster devices the server still lists as active with the same key. A server row that is
  not on the roster gets nothing and is removed at the next sync. Approval and recovery add to the roster
  in the same transaction as the server change (compare-and-swap).
- Residual: a removed adult who still holds an old key and colludes with a compromised server could forge
  a link for the epoch that removed them. Closing this needs per-device signing keys; recorded for the
  independent cryptography review.

## 5. Syncing and conflicts

- The server keeps one current record per household: `epoch`, `version`, `iv`, `ciphertext`.
- Writes are compare-and-swap on `version`. On a clash, the device fetches the latest, decrypts,
  and does a three-way merge with its last-synced copy (kept locally):
  - **marks**: per action key; a side that changed since the base wins; if both changed, the later
    done day wins, then the later "until" day.
  - **people**: per person id, the same rule; if both changed one person, the other adult's
    version is kept and the screen says so in one line. A removal wins over an edit. Two adults who each
    add someone from the same base get the same first free id; this browser's addition is moved to a
    fresh id, with its marks, owner suffixes, links and log entries, before merging.
  - **shared**: three-way set merge against the base, so an uncontested removal stays removed.
  - **checkIns, log**: append-only: union, sorted by day, trimmed to the slice limits (log entries for
    removed people are dropped).
  - The merged record must pass the strict readers or nothing is written.
- Sync runs when the plan is opened, after each saved change, and on return to the tab. No
  background polling, no push notifications.

## 6. Removing, leaving and rotation

- Any adult can **remove** another adult or a device, and can **leave**. The server deletes those
  device rows and their wrapped keys at once, and refuses their reads and writes from then on.
- Removal **rotates** atomically: the removing device makes a new `K'`, re-encrypts the record,
  wraps `K'` to every remaining active device and posts it all as one transaction (epoch + 1). A
  removed device keeps what it had already seen (we cannot reach into it) but gets nothing new.
- Rotation makes the old printed recovery code useless; the screen offers a new one.
- Leaving keeps your own copy in this browser unless you choose **Leave and remove from this
  browser**.

## 7. Threat model

| Threat | Mitigation | What remains (honest) |
| --- | --- | --- |
| KeepWise server, database or staff read data | Ciphertext only; keys never sent; fixed-size records | Server sees which accounts share a household, device count, write times. Stated plainly in the privacy notice |
| Server swaps keys (man in the middle) | Safety code checked by people before any key is wrapped | People who skip the check are exposed to a malicious server; the screen makes the check the only button path |
| Leaked or forwarded invite link | Token hashed, 24 h, single use; pending device needs approval | A member who approves without checking the code |
| Lost or stolen device | Remove it from another device; rotation | Data it already holds stays on it until wiped (device lock is outside our control) |
| Lose every device | Optional printed recovery code | No code and no device: the server copy cannot be read by anyone, including us. We say this before anyone starts |
| Replay or rollback by the server | AAD binds household, epoch and version; devices refuse a version lower than the last they saw | A server can withhold updates (availability), not forge them |
| Account erasure | `on delete cascade` from `users`; a household with no adults left is deleted | Other adults keep their own copies |

### Domestic abuse and unsafe households (specialist review still required)

The person who sets up sharing may be the abuser, and the household plan is a list of each
person's accounts, recovery contacts and who they check with.

1. **No surveillance features.** Sync carries only the plan. No locations, activity, last-seen,
   read receipts, device lists of other people, message content, or notifications to others.
   Nothing reports what another adult viewed or when.
2. **Everyone sees who can see the plan.** The sharing screen always lists every adult and device
   with access, by masked email and join day. No hidden members or silent joins: every join needs
   a visible approval.
3. **Safe exit.** Any adult can leave at any time without asking anyone. We send no email about
   it. Remaining adults will see the member list change; we say that **before** they leave, with a
   link to the support signposts (Refuge, Women's Aid, Men's Advice Line, police 999/101) on a
   page that does not record the visit. We never promise to erase browser, device or notification
   traces.
4. **Protect the survivor's recovery route.** The plan already records who can get each person
   back into their account. Before an adult joins, the screen shows exactly what they will see.
   Sharing a household plan with someone you're worried about is flagged as a risk, and the
   plan's "check who can recover your accounts" action links to the first-hour and account
   pages.
5. **Removal as protection.** A survivor can remove an abuser; rotation stops new data reaching
   them. The screen says honestly that what they already saw cannot be taken back.
6. **Coerced approval.** Anyone forced to approve a join can remove that adult later. Approvals
   never happen silently or in bulk.
7. **Recovery code risk.** Optional. The sheet says who could use it if they found it.

Open for the specialist (safeguarding) review before any public release: whether each adult
should be able to keep their own person entry "on this device only", and the wording of the exit
and warning screens. Until that review, sync stays behind the launch list (`lib/launch.ts`) and
is used by test households only.

## 8. Server (Supabase Postgres, free tier; Cloudflare Workers)

Migration `supabase/migrations/kwsync_household.sql` (new file; Team 2 / S1 informed):

- `sync_households(id, epoch, version, iv, ciphertext, recovery_wrap, created_at, updated_at)`
- `sync_devices(id, household_id → cascade, user_id → users cascade, public_key, status pending|active,
  wrapped_key, key_epoch, created_at)`
- `sync_invites(token_hash pk, household_id → cascade, created_by, expires_at, used_at)`
- Row level security on with **no** policies; revoked from `anon` and `authenticated`. Only the
  server (service role) can touch them, and only through `kwsync_*` functions that check
  membership, status and versions inside one transaction (compare-and-swap, rotation, approval).

Routes `app/api/sync/**` (session cookie, same-origin check on every POST, `no-store`, size caps,
strict base64 and shape checks). The server never parses the record. All routes are off unless
`/api/sync` is on the launch list.

## 8a. Build notes (7 Dec)

- Browser picks the household and device ids at start (they are sealed into the record and the wrapped key).
- Recovery: a signed-in adult who still has a device row in the household gets the recovery wrap
  (`kwsync_recovery`), unwraps it with the printed code and adds a new device (`kwsync_recover`). It shows in
  the member list like any other device. Rotation clears the recovery wrap; the screen offers a new code.
- Leaving or account erasure leaves fewer active devices than `keyed_devices`; the next member device
  rotates before it may write (`kwsync_put` answers `rotate`).
- **What survives an adult's erasure:** their devices, wrapped keys and invites go at once (cascade). The
  household record stays for the other adults while any remain: it is ciphertext, and its plain content is
  the shared household map (fixed choices about each person by role, never names or free text), which the
  other adults already hold. When the last adult's devices go, the household row is deleted.
- **Open dependency (Team 2, access):** joining needs only sign-in, but the household page needs library
  access today. Until access covers the adults of a member's household, each adult who wants to see the
  plan needs their own membership.
- **Viewer identity (Codex review):** the map is written from its maker's point of view (one `you` entry).
  Each device keeps a `viewer` person id (chosen on the sharing page, device-only, `lib/sync/viewer.ts`
  `useViewer()`). Team 3 renders that person as "You" and the maker's entry by relation (their PR after
  PR 36). Null keeps today's behaviour.
- **Team 3 hooks:** `components/sync/HouseholdSync.tsx` (mount on the household page; one status line and
  a link) and a link to `/library/household/sharing`.

## 9. Browser storage (privacy guard: Tier 2 entries)

IndexedDB database `keepwise-sync`: the device's non-extractable private key, the household id,
the device id, the last seen version and epoch, and the last-synced copy for merging. **Stop
sharing on this browser** deletes the database.

## 10. Tests and proof before merge

- Unit: wrap and unwrap round trips; tampered ciphertext, IV, AAD, epoch or version is rejected;
  padding is fixed; safety codes match on both sides and differ for different keys; merge cases
  (both edited, one edited, removal mid-edit); strict readers reject bad merged records.
- Routes: auth required, wrong device or household refused, pending device gets no record,
  compare-and-swap clash, rotation drops the removed device, invite expiry and single use.
- Database tests (`npm run test:db`) for the `kwsync_*` functions and erasure cascade.
- Two-browser walk in Playwright: start, invite, check code, approve, edit on both, clash, remove.
- Codex review of design and code, and the 10/10 gate green. Independent cryptography and
  safeguarding reviews are recorded as open before public release, not before merge.
