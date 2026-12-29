-- Roll-92 Q03 J01-2: a fourth store-review account, "deletion" (lib/auth/reviewer.ts), which reviewers delete to try account
-- deletion so the other three keep their states. It gets its own five guesses like the others.
-- Apply after kws_reviewer_lock_per_account.sql and before deploying the code that knows the "deletion" slot. Safe to run twice.
-- Rollback: re-apply the check from kws_reviewer_lock_per_account.sql (delete any 'deletion' row first).
begin;

alter table kws_reviewer_locks drop constraint if exists kws_reviewer_locks_slot_check;
alter table kws_reviewer_locks add constraint kws_reviewer_locks_slot_check
  check (slot in ('none','expired','active','deletion'));

commit;
