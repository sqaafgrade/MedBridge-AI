CREATE TABLE IF NOT EXISTS "organization_invite" (
  "id" text PRIMARY KEY NOT NULL,
  "tenant_id" text NOT NULL,
  "code" text NOT NULL,
  "email" text,
  "role" text NOT NULL,
  "facility_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_by" text NOT NULL,
  "expires_at" text NOT NULL,
  "used_by" text,
  "used_at" text,
  "created_at" text NOT NULL,
  CONSTRAINT "invite_role" CHECK ("organization_invite"."role" in ('coordinator','manager','viewer'))
);
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'organization_invite_tenant_id_tenant_id_fk') THEN
    ALTER TABLE "organization_invite" ADD CONSTRAINT "organization_invite_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'organization_invite_created_by_app_user_uid_fk') THEN
    ALTER TABLE "organization_invite" ADD CONSTRAINT "organization_invite_created_by_app_user_uid_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("uid") ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'organization_invite_used_by_app_user_uid_fk') THEN
    ALTER TABLE "organization_invite" ADD CONSTRAINT "organization_invite_used_by_app_user_uid_fk" FOREIGN KEY ("used_by") REFERENCES "public"."app_user"("uid") ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "org_invite_code_idx" ON "organization_invite" USING btree ("code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "org_invite_tenant_idx" ON "organization_invite" USING btree ("tenant_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "facility_access_facility_idx" ON "facility_access" USING btree ("tenant_id", "facility_id");
--> statement-breakpoint
ALTER FUNCTION public.medbridge_immutable_audit() SET search_path = pg_catalog, public;
--> statement-breakpoint
DO $$
DECLARE
  tbl text;
  all_tables text[] := ARRAY[
    'tenant', 'app_user', 'membership', 'facility', 'facility_access',
    'medicine', 'batch', 'consumption', 'supplier', 'supplier_offer',
    'route', 'receipt', 'proposal', 'proposal_line', 'approval',
    'transit', 'audit_event', 'notification', 'simulation_run',
    'idempotency', 'rate_limit', 'organization_invite'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "deny_client_api" ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY "deny_client_api" ON public.%I AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)',
        tbl
      );
    END IF;
  END LOOP;
END $$;
