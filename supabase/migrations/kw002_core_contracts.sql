-- KW-002: additive contracts for the existing adult-owned automated flow.
-- Apply after supabase/schema.sql. No existing row is converted or deleted.
-- Rollback procedure: docs/chat-build/KW-002_DATA_CONTRACTS.md.
begin;

-- The verified auth subject is not a caller-supplied email or app user id.
alter table users add column auth_subject uuid;
create unique index users_auth_subject_key on users (auth_subject)
  where auth_subject is not null;

create table households (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint households_id_owner_key unique (id, owner_user_id)
);
create index households_owner_idx on households (owner_user_id);
alter table households enable row level security;
-- Deliberately no anon/authenticated policies. Only server code using getDb()
-- may persist, after resolving the session and checking ownership itself.

alter table questionnaires
  add column household_id uuid,
  add column contract_version smallint,
  add column age_bands text[],
  add constraint questionnaires_household_owner_fk
    foreign key (household_id, user_id)
    references households(id, owner_user_id) on delete cascade,
  add constraint questionnaires_core_v1_check check (
    contract_version is null or coalesce((
      contract_version = 1 and household_id is not null
      and age_bands is not null and array_ndims(age_bands) = 1
      and cardinality(age_bands) between 1 and 5
      and array_position(age_bands, null) is null
      and age_bands <@ array['5-10','11-12','13-14','15-16','17-18']::text[]
      and child_age_band is null and free_text is null
      and jsonb_typeof(answers_jsonb) = 'object'
      and not (answers_jsonb ? 'priority_note')
      and jsonb_typeof(answers_jsonb -> 'age_band') = 'array'
    ), false)
  );
create index questionnaires_household_idx on questionnaires (household_id);
create unique index questionnaires_id_household_owner_key
  on questionnaires (id, household_id, user_id);

alter table plans
  add column household_id uuid,
  add column contract_version smallint,
  add column plan_version integer,
  add column idempotency_key uuid,
  add column content_hash text,
  add column assembly_log_jsonb jsonb,
  add column created_at timestamptz not null default now(),
  add constraint plans_household_owner_fk
    foreign key (household_id, user_id)
    references households(id, owner_user_id) on delete cascade,
  -- The original questionnaire_id FK still SET NULLs that one column when
  -- answers are purged. This deferred companion validates the owner/household
  -- tuple after that action, without nulling the non-null user_id.
  add constraint plans_questionnaire_owner_fk
    foreign key (questionnaire_id, household_id, user_id)
    references questionnaires(id, household_id, user_id)
    deferrable initially deferred,
  add constraint plans_core_v1_check check (
    contract_version is null or coalesce((
      contract_version = 1 and household_id is not null
      and plan_version >= 1 and idempotency_key is not null
      and status = 'delivered' and delivered_at is not null
      and content_mdx is not null and length(content_mdx) > 0
      and content_hash ~ '^[a-f0-9]{64}$'
      and jsonb_typeof(assembly_log_jsonb) = 'object'
      and jsonb_typeof(assembly_log_jsonb -> 'engineVersion') = 'string'
      and length(assembly_log_jsonb ->> 'engineVersion') > 0
      and jsonb_typeof(assembly_log_jsonb -> 'assembledAt') = 'string'
      and (assembly_log_jsonb ->> 'signpostHash') ~ '^[a-f0-9]{64}$'
      and jsonb_typeof(assembly_log_jsonb -> 'answerOptions') = 'object'
      and not ((assembly_log_jsonb -> 'answerOptions') ? 'priority_note')
      and jsonb_typeof(assembly_log_jsonb -> 'blocks') = 'array'
      and jsonb_typeof(assembly_log_jsonb -> 'interpolation') = 'object'
    ), false)
  );
create unique index plans_household_request_key
  on plans (household_id, idempotency_key) where contract_version = 1;
create unique index plans_household_version_key
  on plans (household_id, plan_version) where contract_version = 1;

-- purchases/subscriptions remain the only paid-access source. Historical
-- concierge, review statuses and free-text fields are retained for compatibility
-- but excluded from the new TypeScript writes; no manual customer review added.
commit;
