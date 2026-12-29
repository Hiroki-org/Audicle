-- Enable Row-Level Security (RLS) on all public tables and harden public schema privileges.
-- Audicle authenticates users via NextAuth in Next.js server Route Handlers and accesses
-- Supabase exclusively from the server using SUPABASE_SERVICE_ROLE_KEY.
-- Direct anon/authenticated PostgREST access to tables and RPC functions is denied.
--
-- IMPORTANT (Zero-downtime rollout):
-- Deploy the updated web-app-vercel code using SUPABASE_SERVICE_ROLE_KEY BEFORE applying
-- this migration to production.

BEGIN;

-- 1. Enable RLS on all tables in public (resolves Supabase Advisor: rls_disabled_in_public)
ALTER TABLE IF EXISTS public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audio_cache_index ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.playlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.article_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.article_access_log ENABLE ROW LEVEL SECURITY;

-- 2. Remove overly permissive legacy policies for public/authenticated roles
--    (resolves Supabase Advisor: rls_policy_always_true)
DO $$
BEGIN
  IF to_regclass('public.article_stats') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Allow authenticated insert/update" ON public.article_stats;
    DROP POLICY IF EXISTS "Allow public read access" ON public.article_stats;
  END IF;

  IF to_regclass('public.article_access_log') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Allow authenticated access" ON public.article_access_log;
  END IF;
END
$$;

-- 3. Restrict table access strictly to service_role (defense-in-depth + explicit RLS policy)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'articles',
    'audio_cache_index',
    'playlist_items',
    'playlists',
    'user_settings',
    'article_stats',
    'article_access_log'
  ]
  LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS "Service role full access" ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY "Service role full access" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
        tbl
      );
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', tbl);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);
    END IF;
  END LOOP;
END
$$;

-- 4. Lock down PostgREST-callable RPC functions (including SECURITY DEFINER RPCs)
--    and pin search_path on all public functions (resolves function_search_path_mutable)
DO $$
DECLARE
  fn_sig TEXT;
BEGIN
  FOREACH fn_sig IN ARRAY ARRAY[
    'public.add_cached_chunk(text, text, text)',
    'public.remove_cached_chunk(text, text, text)',
    'public.update_completed_playback(text, text, boolean)',
    'public.add_playlist_item_at_end(uuid, uuid)',
    'public.bulk_update_playlist_items(uuid, uuid[], uuid[])',
    'public.set_default_playlist(text, uuid)',
    'public.increment_article_stats(character varying, text, text, character varying, character varying, integer, integer, boolean)'
  ]
  LOOP
    IF to_regprocedure(fn_sig) IS NOT NULL THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn_sig);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn_sig);
      EXECUTE format('ALTER FUNCTION %s SET search_path = public', fn_sig);
    END IF;
  END LOOP;

  FOREACH fn_sig IN ARRAY ARRAY[
    'public.set_playlist_item_position()',
    'public.update_updated_at_column()'
  ]
  LOOP
    IF to_regprocedure(fn_sig) IS NOT NULL THEN
      EXECUTE format('ALTER FUNCTION %s SET search_path = public', fn_sig);
    END IF;
  END LOOP;
END
$$;

COMMIT;
