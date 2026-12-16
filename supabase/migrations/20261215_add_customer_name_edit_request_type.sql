-- Extend public.projection_requests to also carry structured Admin operational requests
-- such as Customer Name Correction requests raised from the Ask Help assistant.
-- Strictly additive & backwards-compatible: all existing rows default to 'missed_projection'.

alter table public.projection_requests
  add column if not exists request_type text not null default 'missed_projection',
  add column if not exists request_payload jsonb not null default '{}'::jsonb;

alter table public.projection_requests
  drop constraint if exists projection_requests_request_type_check;

alter table public.projection_requests
  add constraint projection_requests_request_type_check
  check (request_type in ('missed_projection', 'customer_name_edit', 'admin_request'));

create index if not exists idx_projection_requests_type_status_created
  on public.projection_requests (request_type, status, created_at desc);
