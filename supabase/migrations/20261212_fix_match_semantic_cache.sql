-- Fix PostgreSQL parameter-name shadowing in match_semantic_cache.
-- Previously, unqualified `query_embedding` resolved to table column `sc.query_embedding`,
-- causing `1 - (sc.query_embedding <=> sc.query_embedding)` to always equal 1.0 (false 100% cache hit).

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
