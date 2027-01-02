-- Runs the two background jobs on a schedule: bill/budget reminders every morning and the
-- social digest every Monday.
--
-- The database calls the edge functions with a secret it generates and keeps in Vault, so
-- nobody has to copy a key anywhere. The jobs do nothing until the project's own address is
-- in Vault too (run once per project):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'job_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'job_secret',
      'Sent by scheduled jobs to edge functions'
    );
  end if;
end $$;

-- Lets the edge functions check that secret without being able to read it.
create or replace function public.is_job_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'job_secret' and decrypted_secret = p_secret
  );
$$;
revoke all on function public.is_job_secret(text) from public, anon, authenticated;
grant execute on function public.is_job_secret(text) to service_role;

create or replace function public.run_background_job(p_function text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if p_function not in ('process-reminders', 'social-weekly-digest') then
    raise exception 'Unknown job: %', p_function;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'job_secret';
  if v_url is null or v_secret is null then
    raise notice 'Background jobs are not set up for this project; skipping %', p_function;
    return null;
  end if;
  return net.http_post(
    url := v_url || '/functions/v1/' || p_function,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;
revoke all on function public.run_background_job(text) from public, anon, authenticated, service_role;

-- Times are UTC; Dubai is UTC+4. cron.schedule replaces a job that has the same name.
select cron.schedule('process-reminders', '50 4 * * *', $$select public.run_background_job('process-reminders')$$);
select cron.schedule('social-weekly-digest', '10 5 * * 1', $$select public.run_background_job('social-weekly-digest')$$);
