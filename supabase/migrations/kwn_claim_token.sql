-- KeepWise notices: a send is finished only by the claim that took it (A02 J01-10).
-- Apply after kws_gift_refund.sql, before deploying the notices code that calls the five-argument kwn_finish.
--
-- A send that is taken again (its lease ran out, or a failed or unknown try is retried) keeps its row id. The
-- four-argument kwn_finish checks only the id and the claimed state, so a slow earlier worker could record its
-- outcome or provider id over the newer worker's claim. Every claim sets claimed_at to the time the caller gave
-- kwn_claim, and a send is only taken again minutes later (the lease, or the pause between tries), so that time
-- names one claim. This kwn_finish takes it too, and refuses a send whose claim has moved on.
create function kwn_finish(send uuid, outcome text, provider text, at timestamptz, claimed timestamptz) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  -- The row lock holds the claim until the outcome is recorded in this same step.
  perform 1 from notice_sends where id = send and state = 'claimed' and claimed_at = claimed for update;
  if not found then raise exception 'not_claimed'; end if;
  perform kwn_finish(send, outcome, provider, at);
end $$;

revoke all on function kwn_finish(uuid,text,text,timestamptz,timestamptz) from public, anon, authenticated;
grant execute on function kwn_finish(uuid,text,text,timestamptz,timestamptz) to service_role;
