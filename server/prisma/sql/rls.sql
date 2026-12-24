-- StayDine Multi-Tenant SaaS — Defense-in-Depth PostgreSQL Row-Level Security (RLS)
--
-- IMPORTANT:
-- 1. This script is OPTIONAL defense-in-depth designed for a dedicated non-owner
--    PostgreSQL application role (e.g. `staydine_app`). Table owners bypass RLS
--    unless `FORCE ROW LEVEL SECURITY` is enabled.
-- 2. Before enabling on a production database, ensure every transaction executed
--    by the application role sets:
--      SELECT set_config('app.current_org_id', '<org_id>', true);
--    (or for Platform Super Admin maintenance jobs:
--      SELECT set_config('app.rls_bypass', 'on', true);)
-- 3. Never run `FORCE ROW LEVEL SECURITY` against a migration/seed role without
--    setting `app.rls_bypass = 'on'`.

CREATE OR REPLACE FUNCTION staydine_rls_allows(row_org_id text)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    current_setting('app.rls_bypass', true) = 'on'
    OR (
      current_setting('app.current_org_id', true) IS NOT NULL
      AND current_setting('app.current_org_id', true) <> ''
      AND row_org_id = current_setting('app.current_org_id', true)
    );
$$;

DO $$
DECLARE
  tbl text;
  tenant_tables text[] := ARRAY[
    'branches',
    'memberships',
    'invitations',
    'subscriptions',
    'restaurant_tables',
    'table_reservations',
    'dining_sessions',
    'menu_categories',
    'menu_items',
    'restaurant_orders',
    'kitchen_order_tickets',
    'rooms',
    'guests',
    'bookings',
    'guest_stays',
    'room_charges',
    'invoices',
    'payments',
    'tax_configurations',
    'discounts',
    'app_settings'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (staydine_rls_allows("organizationId")) WITH CHECK (staydine_rls_allows("organizationId"));',
      tbl
    );
  END LOOP;
END $$;

-- Audit logs allow NULL organizationId for platform-level events.
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_policy ON audit_logs;
CREATE POLICY tenant_isolation_policy ON audit_logs
  USING (
    current_setting('app.rls_bypass', true) = 'on'
    OR (
      "organizationId" IS NOT NULL
      AND staydine_rls_allows("organizationId")
    )
  )
  WITH CHECK (
    current_setting('app.rls_bypass', true) = 'on'
    OR "organizationId" IS NULL
    OR staydine_rls_allows("organizationId")
  );
