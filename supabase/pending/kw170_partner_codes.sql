-- KW170 draft migration. Do not apply. Depends on public.users.
begin;

create table public.kw170_partners (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  active boolean not null default false
);

create table public.kw170_partner_codes (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.kw170_partners(id),
  code_hash text unique check (code_hash ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz not null default now() check (isfinite(issued_at)),
  expires_at timestamptz not null check (isfinite(expires_at) and expires_at > issued_at),
  access_days integer not null check (access_days between 1 and 9999),
  revoked_at timestamptz check (isfinite(revoked_at) and revoked_at >= issued_at),
  redeemed_at timestamptz check (redeemed_at >= issued_at and redeemed_at < expires_at),
  recipient_id uuid references public.users(id) on delete set null,
  -- As for gifts, detaching an erased recipient leaves the code spent.
  check (recipient_id is null or redeemed_at is not null),
  check (redeemed_at is null or revoked_at is null),
  check ((code_hash is not null) = (revoked_at is null and redeemed_at is null))
);
create index kw170_codes_partner on public.kw170_partner_codes(partner_id);
create index kw170_codes_recipient on public.kw170_partner_codes(recipient_id);

alter table public.kw170_partners enable row level security;
alter table public.kw170_partner_codes enable row level security;
-- Closed even to the application service role until a separate integration review.
revoke all on public.kw170_partners, public.kw170_partner_codes from public, anon, authenticated, service_role;

commit;
