-- Siroi Missed Projection Requests & Admin Approval Notifications
-- Supports: Admin Dashboard BoardUI Notification Center (Sharju & Surchand),
-- Approve (auto-lodges projection) / Reject / Delete, and live Branch approval notifications.

create table if not exists public.projection_requests (
  id uuid primary key default gen_random_uuid(),
  ticket_id text not null,
  branch_id text not null,
  branch_name text not null,
  state_head_name text not null,
  entry_date text not null,
  date_label text not null,
  requested_by_name text not null,
  requested_by_email text not null,
  recipient_admin_email text not null,
  recipient_admin_name text not null,
  projection_breakdown jsonb not null default '{}'::jsonb,
  total_amount numeric not null default 0,
  lapse_reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_read boolean not null default false,
  branch_read boolean not null default false,
  decision_by_email text,
  decision_by_name text,
  decision_note text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projection_requests_status_created
  on public.projection_requests (status, created_at desc);

create index if not exists idx_projection_requests_branch_date
  on public.projection_requests (branch_id, entry_date, created_at desc);

create index if not exists idx_projection_requests_requester
  on public.projection_requests (requested_by_email, created_at desc);

alter table public.projection_requests enable row level security;

-- Helper: returns true for Sharju or Surchand (authorized projection approvers)
create or replace function public.is_projection_approver()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt()->>'email', '')) in (
    'sharjuthoudam@siroiforex.com',
    'surchanddsingh@siroiforex.com'
  );
$$;

-- Helper: maps an authenticated user's email to their assigned branch_id (or null for multi-branch)
create or replace function public.user_assigned_branch_id()
returns text
language sql
stable
as $$
  select case lower(coalesce(auth.jwt()->>'email', ''))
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

-- SELECT: Approvers & super-admins see all; branches/users see their own requests or their branch's requests
drop policy if exists "projection_requests_select" on public.projection_requests;
create policy "projection_requests_select"
  on public.projection_requests
  for select
  to authenticated
  using (
    public.is_projection_approver()
    or lower(coalesce(auth.jwt()->>'email', '')) in ('executive@siroiforex.com', 'tomas@siroiforex.com')
    or lower(requested_by_email) = lower(coalesce(auth.jwt()->>'email', ''))
    or (public.user_assigned_branch_id() is not null and branch_id = public.user_assigned_branch_id())
  );

-- INSERT: Any authenticated user can raise a pending missed-projection request
drop policy if exists "projection_requests_insert" on public.projection_requests;
create policy "projection_requests_insert"
  on public.projection_requests
  for insert
  to authenticated
  with check (
    auth.uid() is not null
    and status = 'pending'
  );

-- UPDATE: Approvers (Sharju & Surchand) can approve/reject/read; branch users can only mark branch_read
drop policy if exists "projection_requests_update" on public.projection_requests;
create policy "projection_requests_update"
  on public.projection_requests
  for update
  to authenticated
  using (
    public.is_projection_approver()
    or lower(requested_by_email) = lower(coalesce(auth.jwt()->>'email', ''))
    or (public.user_assigned_branch_id() is not null and branch_id = public.user_assigned_branch_id())
  )
  with check (
    public.is_projection_approver()
    or lower(requested_by_email) = lower(coalesce(auth.jwt()->>'email', ''))
    or (public.user_assigned_branch_id() is not null and branch_id = public.user_assigned_branch_id())
  );

-- DELETE: Strictly Sharju & Surchand only
drop policy if exists "projection_requests_delete" on public.projection_requests;
create policy "projection_requests_delete"
  on public.projection_requests
  for delete
  to authenticated
  using (public.is_projection_approver());

-- Guard trigger: prevent non-approvers from modifying status, numbers, or decision metadata
create or replace function public.guard_projection_request_update()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if not public.is_projection_approver() then
    if new.status is distinct from old.status
       or new.projection_breakdown is distinct from old.projection_breakdown
       or new.total_amount is distinct from old.total_amount
       or new.lapse_reason is distinct from old.lapse_reason
       or new.decision_by_email is distinct from old.decision_by_email
       or new.decision_by_name is distinct from old.decision_by_name
       or new.decision_note is distinct from old.decision_note
       or new.decided_at is distinct from old.decided_at
       or new.admin_read is distinct from old.admin_read then
      raise exception 'Only Sharju or Surchand can approve, reject, or modify projection requests.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_projection_request_update on public.projection_requests;
create trigger trg_guard_projection_request_update
  before update on public.projection_requests
  for each row
  execute function public.guard_projection_request_update();

-- Enable Supabase Realtime so Admin Dashboard & Branch Terminal receive live updates
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'projection_requests'
  ) then
    alter publication supabase_realtime add table public.projection_requests;
  end if;
end $$;
