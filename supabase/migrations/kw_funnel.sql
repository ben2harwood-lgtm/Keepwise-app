-- F8. No raw event, timestamp, identity, request metadata or arbitrary dimensions.
begin;
create table public.kw_funnel_daily (
  day date not null,
  metric text not null check (metric in (
    'view_code_word', 'view_family_pact', 'view_start', 'view_plan', 'view_sample', 'view_checklist',
    'share_code_word', 'share_family_pact', 'share_start', 'share_plan', 'share_sample', 'share_checklist',
    'card_printed', 'opt_in_confirmed'
  )),
  total bigint not null check (total > 0),
  primary key (day, metric)
);
alter table public.kw_funnel_daily enable row level security;
revoke all on public.kw_funnel_daily from public, anon, authenticated, service_role;

-- Today plus the preceding 89 UK calendar days. Also called by the daily notices job.
create function public.kw_funnel_prune() returns void
language sql security definer set search_path = '' as $$
  delete from public.kw_funnel_daily where day < (now() at time zone 'Europe/London')::date - 89;
$$;

create function public.kw_funnel_increment(metric text) returns void
language sql security definer set search_path = '' as $$
  select public.kw_funnel_prune();
  insert into public.kw_funnel_daily as counts (day, metric, total)
    values ((now() at time zone 'Europe/London')::date, $1, 1)
    on conflict (day, metric) do update set total = counts.total + 1;
$$;

-- Return one bounded array so the API's row limit cannot truncate a busy window.
create function public.kw_funnel_counts() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(t order by day desc, metric), '[]'::jsonb)
  from public.kw_funnel_daily t
  where day between (now() at time zone 'Europe/London')::date - 89 and (now() at time zone 'Europe/London')::date;
$$;

revoke all on function public.kw_funnel_increment(text), public.kw_funnel_prune(), public.kw_funnel_counts()
  from public, anon, authenticated;
grant execute on function public.kw_funnel_increment(text), public.kw_funnel_prune(), public.kw_funnel_counts()
  to service_role;
commit;
