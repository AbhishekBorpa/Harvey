-- Custom SQL migration: extensions + row-level security (second line of defence)
-- The permissions package is the first line; RLS backs it.
--
-- Reversible:
--   DO $$ DECLARE t text; BEGIN
--     FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='public' LOOP
--       EXECUTE format('DROP POLICY IF EXISTS workspace_isolation ON %I', t);
--     END LOOP;
--   END $$;
--   DROP ROLE IF EXISTS app_user;
--   DROP EXTENSION IF EXISTS vector;

-- pgvector is enabled now so chunk embeddings can land without another extension migration.
CREATE EXTENSION IF NOT EXISTS vector;

-- Dedicated role for RLS policies. NOLOGIN: in dev the app connects as the table owner
-- (RLS is bypassed by the owner); in prod the app must connect as a non-owner role for
-- these policies to apply. Policies fail closed when app.current_workspace_id is unset.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN NOINHERIT;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;

-- Tables that carry workspace_id directly.
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT table_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_name = 'workspace_id'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS workspace_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY workspace_isolation ON %I FOR ALL TO app_user USING (workspace_id = current_setting(''app.current_workspace_id'', true)::uuid)',
      t
    );
  END LOOP;
END $$;

-- workspace itself: scope on its own id.
ALTER TABLE workspace ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS workspace_isolation ON workspace;
CREATE POLICY workspace_isolation ON workspace
  FOR ALL TO app_user
  USING (id = current_setting('app.current_workspace_id', true)::uuid);

-- Tables scoped through a workspace_id-carrying parent.
DO $$
DECLARE
  specs text[][] := ARRAY[
    ['group_member',   '"group" g',  'g.id = group_id'],
    ['matter_acl',     'matter m',   'm.id = matter_id'],
    ['document_version', 'document d', 'd.id = document_id'],
    ['chunk',          'document d', 'd.id = document_id'],
    ['message',        'thread t',   't.id = thread_id'],
    ['run_step',       'run r',      'r.id = run_id'],
    ['approval',       'run r',      'r.id = run_id'],
    ['agent_trigger',  'agent a',    'a.id = agent_id']
  ];
  spec text[];
  t text;
BEGIN
  FOREACH spec SLICE 1 IN ARRAY specs LOOP
    t := spec[1];
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS workspace_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY workspace_isolation ON %I FOR ALL TO app_user USING (EXISTS (SELECT 1 FROM %s WHERE %s AND %I.workspace_id = current_setting(''app.current_workspace_id'', true)::uuid))',
      t, spec[2], spec[3], split_part(spec[2], ' ', 2)
    );
  END LOOP;
END $$;
