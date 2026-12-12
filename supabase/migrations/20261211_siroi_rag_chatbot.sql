-- Siroi Data Entry RAG Chatbot Infrastructure
-- Includes: pgvector V2 manual chunks, RBAC-scoped semantic cache, full prompt/answer trace logs, and wrong-answer feedback.

create extension if not exists vector;

-- 1. V2 User Manual Chunks & Embeddings (768-dim for free Gemini text-embedding-004)
create table if not exists public.rag_manual_chunks (
  id uuid primary key default gen_random_uuid(),
  chunk_key text unique not null,
  manual_version text not null default 'v2',
  section_number text not null,
  section_title text not null,
  content text not null,
  keywords text[] not null default '{}',
  allowed_roles text[] not null default '{branch_mis,branch_head,executive,surchand,sharju}',
  embedding vector(768),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_rag_manual_chunks_version
  on public.rag_manual_chunks (manual_version);

create index if not exists idx_rag_manual_chunks_embedding
  on public.rag_manual_chunks
  using hnsw (embedding vector_cosine_ops);

-- 2. RBAC-Scoped Semantic Cache (Chatbot only; isolated by role_scope + branch_scope)
create table if not exists public.rag_semantic_cache (
  id uuid primary key default gen_random_uuid(),
  role_scope text not null,
  branch_scope text not null,
  manual_version text not null default 'v2',
  query_text text not null,
  query_embedding vector(768) not null,
  response_payload jsonb not null,
  model_used text not null,
  hit_count integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists idx_rag_semantic_cache_scope
  on public.rag_semantic_cache (role_scope, branch_scope, expires_at);

create index if not exists idx_rag_semantic_cache_embedding
  on public.rag_semantic_cache
  using hnsw (query_embedding vector_cosine_ops);

-- 3. Observability: Full Question/Answer/Prompt/Guardrail Traces
create table if not exists public.chatbot_traces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  user_email text not null,
  verified_role text not null,
  branch_scope text,
  question text not null,
  input_classification text not null,
  guardrail_triggered boolean not null default false,
  guardrail_reason text,
  retrieved_chunk_keys text[] not null default '{}',
  retrieved_scores double precision[] not null default '{}',
  prompt_snapshot text,
  answer text not null,
  pii_redactions integer not null default 0,
  route text not null default 'self_service',
  model_used text not null,
  cache_hit boolean not null default false,
  latency_ms integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_chatbot_traces_created
  on public.chatbot_traces (created_at desc);

create index if not exists idx_chatbot_traces_user
  on public.chatbot_traces (user_email, created_at desc);

-- 4. Observability: Wrong-Answer & Quality Feedback
create table if not exists public.chatbot_feedback (
  id uuid primary key default gen_random_uuid(),
  trace_id uuid references public.chatbot_traces(id) on delete set null,
  user_email text not null,
  verified_role text not null,
  branch_scope text,
  question text not null,
  answer text not null,
  rating text not null check (rating in ('helpful', 'wrong_answer')),
  correction_note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_chatbot_feedback_rating
  on public.chatbot_feedback (rating, created_at desc);

-- 5. Vector Similarity RPC: Match V2 Manual Chunks (RBAC-filtered)
create or replace function public.match_manual_chunks(
  query_embedding vector(768),
  match_threshold double precision default 0.55,
  match_count integer default 4,
  user_role text default 'branch_mis'
)
returns table (
  chunk_key text,
  section_number text,
  section_title text,
  content text,
  similarity double precision
)
language sql
stable
as $$
  select
    c.chunk_key,
    c.section_number,
    c.section_title,
    c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.rag_manual_chunks c
  where c.manual_version = 'v2'
    and c.embedding is not null
    and user_role = any(c.allowed_roles)
    and 1 - (c.embedding <=> query_embedding) >= match_threshold
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

-- 6. Vector Similarity RPC: Match RBAC-Isolated Semantic Cache
-- NOTE: Qualify parameter as match_semantic_cache.query_embedding so it is NEVER shadowed by column sc.query_embedding!
create or replace function public.match_semantic_cache(
  query_embedding vector(768),
  p_role_scope text,
  p_branch_scope text,
  similarity_threshold double precision default 0.94
)
returns table (
  id uuid,
  response_payload jsonb,
  model_used text,
  similarity double precision
)
language sql
stable
as $$
  select
    sc.id,
    sc.response_payload,
    sc.model_used,
    1 - (sc.query_embedding <=> match_semantic_cache.query_embedding) as similarity
  from public.rag_semantic_cache sc
  where sc.manual_version = 'v2'
    and sc.role_scope = p_role_scope
    and sc.branch_scope = p_branch_scope
    and sc.expires_at > now()
    and 1 - (sc.query_embedding <=> match_semantic_cache.query_embedding) >= similarity_threshold
  order by sc.query_embedding <=> match_semantic_cache.query_embedding
  limit 1;
$$;

-- Row Level Security (Strict Default Deny; Edge Functions use Service Role, Feedback allows own inserts)
alter table public.rag_manual_chunks enable row level security;
alter table public.rag_semantic_cache enable row level security;
alter table public.chatbot_traces enable row level security;
alter table public.chatbot_feedback enable row level security;

drop policy if exists "Authenticated users can insert own chatbot feedback" on public.chatbot_feedback;
create policy "Authenticated users can insert own chatbot feedback"
  on public.chatbot_feedback
  for insert
  to authenticated
  with check (lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "Super admins can view chatbot traces" on public.chatbot_traces;
create policy "Super admins can view chatbot traces"
  on public.chatbot_traces
  for select
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'sharjuthoudam@siroiforex.com',
      'surchanddsingh@siroiforex.com',
      'tomas@siroiforex.com',
      'executive@siroiforex.com'
    )
  );

drop policy if exists "Super admins can view chatbot feedback" on public.chatbot_feedback;
create policy "Super admins can view chatbot feedback"
  on public.chatbot_feedback
  for select
  to authenticated
  using (
    lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'sharjuthoudam@siroiforex.com',
      'surchanddsingh@siroiforex.com',
      'tomas@siroiforex.com',
      'executive@siroiforex.com'
    )
  );
