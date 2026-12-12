-- Fix projection_requests RLS for Phone/WhatsApp OTP logins (Sharju & Surchand)
-- Phone-OTP sessions in Supabase Auth have auth.jwt()->>'email' = NULL and carry
-- the verified number in auth.jwt()->>'phone'. Resolve canonical identity strictly
-- from cryptographically signed JWT claims (email or verified phone).

create or replace function public.effective_projection_email()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(lower(trim(coalesce(auth.jwt()->>'email', ''))), ''),
    case right(regexp_replace(coalesce(auth.jwt()->>'phone', ''), '[^0-9]', '', 'g'), 10)
      when '8118925964' then 'surchanddsingh@siroiforex.com'
      when '8974053213' then 'surchanddsingh@siroiforex.com'
      when '8974053214' then 'sharjuthoudam@siroiforex.com'
      when '9706994547' then 'sharjuthoudam@siroiforex.com'
      when '9108306222' then 'sharjuthoudam@siroiforex.com'
      else ''
    end
  );
$$;

create or replace function public.is_projection_approver()
returns boolean
language sql
stable
as $$
  select public.effective_projection_email() in (
    'sharjuthoudam@siroiforex.com',
    'surchanddsingh@siroiforex.com'
  );
$$;

create or replace function public.user_assigned_branch_id()
returns text
language sql
stable
as $$
  select case public.effective_projection_email()
    when 'mis.ghy@siroiforex.com' then 'b1'
    when 'aroop.sharma@siroiforex.com' then 'b1'
    when 'mis.manipur@siroiforex.com' then 'b2'
    when 'ajay.waikhom@siroiforex.com' then 'b2'
    when 'mis.itanagar@siroiforex.com' then 'b3'
    when 'nobin.nani@siroiforex.com' then 'b3'
    when 'mis.mizonaga@siroiforex.com' then 'b4'
    when 'ramesh@siroiforex.com' then 'b4'
    else null
  end;
$$;

drop policy if exists "projection_requests_select" on public.projection_requests;
create policy "projection_requests_select"
  on public.projection_requests
  for select
  to authenticated
  using (
    public.is_projection_approver()
    or public.effective_projection_email() in ('executive@siroiforex.com', 'tomas@siroiforex.com')
    or lower(requested_by_email) = public.effective_projection_email()
    or (public.user_assigned_branch_id() is not null and branch_id = public.user_assigned_branch_id())
  );

drop policy if exists "projection_requests_update" on public.projection_requests;
create policy "projection_requests_update"
  on public.projection_requests
  for update
  to authenticated
  using (
    public.is_projection_approver()
    or lower(requested_by_email) = public.effective_projection_email()
    or (public.user_assigned_branch_id() is not null and branch_id = public.user_assigned_branch_id())
  )
  with check (
    public.is_projection_approver()
    or lower(requested_by_email) = public.effective_projection_email()
    or (public.user_assigned_branch_id() is not null and branch_id = public.user_assigned_branch_id())
  );
