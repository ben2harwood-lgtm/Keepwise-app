-- Bearings data model (spec §6). Postgres / Supabase.
-- HARD GUARDRAIL: no child-identifiable columns anywhere. Child age is a BAND
-- only; never a date of birth. The optional child first name is purged at +30d.
--
-- M1 uses only `events` and `quiz_responses`. The remaining tables are included
-- so the schema is the single source of truth as M2–M5 land. Run in the Supabase
-- SQL editor (or via migration tooling) once the project is provisioned.

create extension if not exists "pgcrypto";

-- ── Users ────────────────────────────────────────────────────────────────────
create table if not exists users (
  id                uuid primary key default gen_random_uuid(),
  email             text unique not null,
  marketing_consent boolean not null default false,  -- separate PECR opt-in
  is_admin          boolean not null default false,
  created_at        timestamptz not null default now()
);

-- ── Purchases (one-off System / Concierge) ───────────────────────────────────
create table if not exists purchases (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references users(id) on delete cascade,
  tier                  text not null check (tier in ('system','concierge')),
  stripe_session_id     text,
  stripe_payment_intent text,
  amount_pence          integer,
  status                text not null default 'paid' check (status in ('paid','refunded')),
  purchased_at          timestamptz not null default now(),
  updates_until         date           -- purchased_at + 12 months ("current" entitlement)
);

-- ── Subscriptions (Stay Current £59/yr) ──────────────────────────────────────
create table if not exists subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references users(id) on delete cascade,
  stripe_subscription_id text,
  status                 text not null check (status in ('active','canceled','past_due')),
  current_period_end     timestamptz
);

-- ── Quiz responses (free readiness check) ────────────────────────────────────
-- No child-identifiable data. Email is optional; marketing_consent is separate.
create table if not exists quiz_responses (
  id                uuid primary key default gen_random_uuid(),
  email             text,
  answers_jsonb     jsonb not null default '{}'::jsonb,
  score             integer,
  band              text check (band in ('good','opportunities','focus')),
  marketing_consent boolean not null default false,
  created_at        timestamptz not null default now()
);

-- ── Questionnaires (gated diagnostic) ────────────────────────────────────────
-- child_age_band is a BAND. NO child-identifiable columns: the optional
-- child_firstname column was REMOVED 2026-07-04 (blueprint 99 §6; audit
-- F5/F35) — "we never ask for your child's name" holds without exception.
create table if not exists questionnaires (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users(id) on delete cascade,
  answers_jsonb   jsonb not null default '{}'::jsonb,
  child_age_band  text check (child_age_band in ('5-10','11-12','13-14','15-16','17-18')),
  free_text       text,            -- reviewed/redacted before storage
  submitted_at    timestamptz not null default now(),
  purge_after     date             -- submitted_at + 30 days
);

-- ── Plans (assisted, human-in-the-loop) ──────────────────────────────────────
-- HARD RULE: status reaches 'delivered' only via an admin publish action (§7.5).
create table if not exists plans (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references users(id) on delete cascade,
  questionnaire_id uuid references questionnaires(id) on delete set null,
  status           text not null default 'draft' check (status in ('draft','in_review','delivered')),
  content_mdx      text,
  pdf_url          text,
  delivered_at     timestamptz
);

-- ── Briefings (monthly currency layer) ───────────────────────────────────────
create table if not exists briefings (
  id       uuid primary key default gen_random_uuid(),
  month    text,
  subject  text,
  body_mdx text,
  sent_at  timestamptz
);

-- ── Events (funnel analytics) ────────────────────────────────────────────────
-- props_jsonb must never carry child-identifiable data (enforced in the API).
create table if not exists events (
  id         uuid primary key default gen_random_uuid(),
  type       text not null,
  user_id    uuid references users(id) on delete set null,
  session_id text,
  props_jsonb jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ── Enquiries (adult B2C Concierge + school/PTA contacts) ───────────────────
-- Adult contact data only. Do not store child names, child schools, screenshots,
-- messages, account handles or incident details here.
create table if not exists enquiries (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('concierge','school')),
  contact_name  text not null,
  email         text not null,
  organisation  text,
  role          text,
  message       text,
  props_jsonb   jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

-- ── Feedback ─────────────────────────────────────────────────────────────────
create table if not exists feedback (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid references plans(id) on delete cascade,
  usefulness integer,
  took_action boolean,
  calmer     text check (calmer in ('calmer','same','worried')),
  recommend  integer,
  notes      text
);

-- ---------------------------------------------------------------------------
-- Row Level Security (audit register F4 / plan 93 R2).
-- The app talks to Postgres ONLY through the service-role key (lib/db.ts),
-- which bypasses RLS — so enabling RLS with no policies is a pure hardening
-- move: the anon and authenticated keys can read/write NOTHING. If client-side
-- access is ever added, write explicit policies here; do not disable RLS.
-- ---------------------------------------------------------------------------
alter table users enable row level security;
alter table purchases enable row level security;
alter table subscriptions enable row level security;
alter table quiz_responses enable row level security;
alter table questionnaires enable row level security;
alter table plans enable row level security;
alter table briefings enable row level security;
alter table events enable row level security;
alter table enquiries enable row level security;
alter table feedback enable row level security;
