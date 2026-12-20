-- Independent of accounts, purchases and recurring notice choices.
begin;
create table plus_interest (
  id uuid primary key default gen_random_uuid(),
  email text unique not null check (email = lower(email) and length(email) between 3 and 254),
  consent_text text not null,
  sender_from text not null,
  consented_at timestamptz not null default now(),
  claimed_at timestamptz
);
-- Repeating a request must not invalidate an earlier withdrawal bookmark.
create table plus_interest_receipts (
  digest text primary key check (digest ~ '^[a-f0-9]{64}$'),
  interest_id uuid not null references plus_interest(id) on delete cascade
);
alter table plus_interest enable row level security;
alter table plus_interest_receipts enable row level security;
revoke all on plus_interest, plus_interest_receipts from public, anon, authenticated, service_role;
grant select, insert, update, delete on plus_interest to service_role;
grant select, insert on plus_interest_receipts to service_role;

create function kw_plus_register(address text, consent text, sender text, receipt text)
returns boolean language sql set search_path = public, pg_temp as $$
  with registered as (
    insert into plus_interest(email, consent_text, sender_from) values (lower(address), consent, sender)
    on conflict (email) do update set consented_at = now()
      where plus_interest.claimed_at is null and plus_interest.consent_text = excluded.consent_text
        and plus_interest.sender_from = excluded.sender_from
    returning id
  ), issued as (
    insert into plus_interest_receipts(digest, interest_id) select receipt, id from registered returning 1
  )
  select exists(select from issued);
$$;

create function kw_plus_withdraw(receipt text)
returns boolean language sql set search_path = public, pg_temp as $$
  with removed as (
    delete from plus_interest i using plus_interest_receipts r
    where r.digest = receipt and r.interest_id = i.id and i.claimed_at is null returning 1
  )
  select exists(select from removed);
$$;

-- Lock and consume at most one request per handoff. No retries after an uncertain send.
create function kw_plus_claim(sender text, consent text)
returns table(id uuid, email text) language sql set search_path = public, pg_temp as $$
  update plus_interest i set claimed_at = now() where i.id = (
    select p.id from plus_interest p
    where p.sender_from = sender and p.consent_text = consent and p.claimed_at is null
    order by p.consented_at, p.id limit 1 for update skip locked
  ) and i.claimed_at is null returning i.id, i.email;
$$;

revoke all on function kw_plus_register(text,text,text,text), kw_plus_withdraw(text), kw_plus_claim(text,text)
  from public, anon, authenticated;
grant execute on function kw_plus_register(text,text,text,text), kw_plus_withdraw(text), kw_plus_claim(text,text)
  to service_role;
commit;
