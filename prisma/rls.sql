-- Row-Level Security for tenant isolation
-- Apply after Prisma migrations with prisma db execute --file prisma/rls.sql.

DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'Client', 'Project', 'Task', 'ProjectMember', 'ResourceProfile',
    'Allocation', 'TimeEntry', 'Invoice', 'InvoiceLine', 'ExpenseEntry', 'AuditLog',
    'Milestone', 'ExpenseCategory', 'AccountingConnection',
    'OrganizationMember'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I
       USING ("organizationId" = current_setting(''app.current_org_id'', true))
       WITH CHECK ("organizationId" = current_setting(''app.current_org_id'', true))',
      tbl
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO psa_app', tbl);
  END LOOP;
END $$;

-- Identity is not in the organizationId loop.
-- Organization is the tenant row. User is global, so a session may see a user
-- only as a member of the current org, or as the single email presented at login.
-- Unset GUCs match nothing (PostgreSQL RLS default-deny when no policy passes).
ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Organization" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_current ON "Organization";
CREATE POLICY org_current ON "Organization"
  USING (id = current_setting('app.current_org_id', true));
DROP POLICY IF EXISTS org_login ON "Organization";
CREATE POLICY org_login ON "Organization"
  USING (
    current_setting('app.login_org_slug', true) IS NOT NULL
    AND slug = current_setting('app.login_org_slug', true)
  );

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_org_member ON "User";
CREATE POLICY user_org_member ON "User"
  USING (
    EXISTS (
      SELECT 1 FROM "OrganizationMember" m
      WHERE m."userId" = "User".id
        AND m."organizationId" = current_setting('app.current_org_id', true)
    )
  );
DROP POLICY IF EXISTS user_login ON "User";
CREATE POLICY user_login ON "User"
  USING (
    current_setting('app.login_email', true) IS NOT NULL
    AND email = current_setting('app.login_email', true)
  );

-- Grant access only to the tables with policies above. Existing grants from
-- older deployments need a separate review, including default privileges.
GRANT USAGE ON SCHEMA public TO psa_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."Organization", public."User" TO psa_app;
