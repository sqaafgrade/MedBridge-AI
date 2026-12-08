CREATE TABLE "approval" (
	"tenant_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"actor" text NOT NULL,
	"side" text NOT NULL,
	"decision" text NOT NULL,
	"at" text NOT NULL,
	CONSTRAINT "approval_tenant_id_proposal_id_side_pk" PRIMARY KEY("tenant_id","proposal_id","side")
);
--> statement-breakpoint
CREATE TABLE "audit_event" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"entity_id" text NOT NULL,
	"metadata" jsonb NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "audit_event_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "batch" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"facility_id" text NOT NULL,
	"medicine_id" text NOT NULL,
	"lot" text NOT NULL,
	"expiry_date" text NOT NULL,
	"on_hand" integer NOT NULL,
	"reserved" integer DEFAULT 0 NOT NULL,
	"unit_cost" integer NOT NULL,
	"status" text NOT NULL,
	CONSTRAINT "batch_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "batch_nonnegative" CHECK ("batch"."on_hand">=0 and "batch"."reserved">=0 and "batch"."reserved"<="batch"."on_hand" and "batch"."unit_cost">=0),
	CONSTRAINT "batch_status" CHECK ("batch"."status" in ('usable','quarantined'))
);
--> statement-breakpoint
CREATE TABLE "consumption" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"facility_id" text NOT NULL,
	"medicine_id" text NOT NULL,
	"date" text NOT NULL,
	"units" double precision,
	"quality_flag" text NOT NULL,
	CONSTRAINT "consumption_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "consumption_positive" CHECK ("consumption"."units" is null or "consumption"."units">=0)
);
--> statement-breakpoint
CREATE TABLE "facility" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"storage_capacity" integer NOT NULL,
	"cold_storage" boolean NOT NULL,
	"kind" text NOT NULL,
	CONSTRAINT "facility_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "facility_capacity" CHECK ("facility"."storage_capacity">=0)
);
--> statement-breakpoint
CREATE TABLE "facility_access" (
	"tenant_id" text NOT NULL,
	"user_id" text NOT NULL,
	"facility_id" text NOT NULL,
	CONSTRAINT "facility_access_tenant_id_user_id_facility_id_pk" PRIMARY KEY("tenant_id","user_id","facility_id")
);
--> statement-breakpoint
CREATE TABLE "idempotency" (
	"tenant_id" text NOT NULL,
	"actor" text NOT NULL,
	"key" text NOT NULL,
	"request_hash" text NOT NULL,
	"response" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "idempotency_tenant_id_actor_key_pk" PRIMARY KEY("tenant_id","actor","key")
);
--> statement-breakpoint
CREATE TABLE "medicine" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"strength" text NOT NULL,
	"form" text NOT NULL,
	"unit" text NOT NULL,
	"storage_class" text NOT NULL,
	CONSTRAINT "medicine_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "medicine_storage" CHECK ("medicine"."storage_class" in ('ambient','cold'))
);
--> statement-breakpoint
CREATE TABLE "membership" (
	"tenant_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "membership_tenant_id_user_id_pk" PRIMARY KEY("tenant_id","user_id"),
	CONSTRAINT "membership_role" CHECK ("membership"."role" in ('coordinator','manager','viewer'))
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"facility_id" text,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"read_by" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "notification_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "supplier_offer" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"supplier_id" text NOT NULL,
	"medicine_id" text NOT NULL,
	"lead_days" integer NOT NULL,
	"pack_size" integer NOT NULL,
	"min_order" integer NOT NULL,
	"unit_cost" integer NOT NULL,
	"available_units" integer NOT NULL,
	CONSTRAINT "supplier_offer_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "offer_positive" CHECK ("supplier_offer"."lead_days">=0 and "supplier_offer"."pack_size">0 and "supplier_offer"."min_order">0 and "supplier_offer"."unit_cost">0 and "supplier_offer"."available_units">=0)
);
--> statement-breakpoint
CREATE TABLE "proposal_line" (
	"tenant_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"batch_id" text NOT NULL,
	"quantity" integer NOT NULL,
	CONSTRAINT "proposal_line_tenant_id_proposal_id_batch_id_pk" PRIMARY KEY("tenant_id","proposal_id","batch_id"),
	CONSTRAINT "line_positive" CHECK ("proposal_line"."quantity">0)
);
--> statement-breakpoint
CREATE TABLE "proposal" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"donor" text NOT NULL,
	"receiver" text NOT NULL,
	"medicine_id" text NOT NULL,
	"route_id" text NOT NULL,
	"status" text NOT NULL,
	"version" integer NOT NULL,
	"evidence_hash" text NOT NULL,
	"created_at" text NOT NULL,
	"reservation_expires_at" text NOT NULL,
	"dispatched_at" text,
	"received_at" text,
	CONSTRAINT "proposal_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "different_facilities" CHECK ("proposal"."donor"<>"proposal"."receiver")
);
--> statement-breakpoint
CREATE TABLE "rate_limit" (
	"key" text PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"hits" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "receipt" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"facility_id" text NOT NULL,
	"medicine_id" text NOT NULL,
	"quantity" integer NOT NULL,
	"expected_at" text NOT NULL,
	"expiry_date" text NOT NULL,
	"lot" text NOT NULL,
	"unit_cost" integer NOT NULL,
	"status" text NOT NULL,
	"source" text NOT NULL,
	CONSTRAINT "receipt_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "receipt_positive" CHECK ("receipt"."quantity">0 and "receipt"."unit_cost">=0)
);
--> statement-breakpoint
CREATE TABLE "route" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"from_facility" text NOT NULL,
	"to_facility" text NOT NULL,
	"duration_hours" double precision NOT NULL,
	"distance_km" double precision NOT NULL,
	"cost" integer NOT NULL,
	"capacity" integer NOT NULL,
	"storage_class" text NOT NULL,
	"available" boolean NOT NULL,
	CONSTRAINT "route_tenant_id_id_pk" PRIMARY KEY("tenant_id","id"),
	CONSTRAINT "route_positive" CHECK ("route"."duration_hours">=0 and "route"."distance_km">=0 and "route"."cost">=0 and "route"."capacity">=0)
);
--> statement-breakpoint
CREATE TABLE "simulation_run" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"as_of" text NOT NULL,
	"config" jsonb NOT NULL,
	"data_revision" integer NOT NULL,
	"result" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supplier" (
	"id" text NOT NULL,
	"tenant_id" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "supplier_tenant_id_id_pk" PRIMARY KEY("tenant_id","id")
);
--> statement-breakpoint
CREATE TABLE "tenant" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"as_of" text NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"simulated" boolean DEFAULT true NOT NULL,
	"public_demo" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transit" (
	"tenant_id" text NOT NULL,
	"proposal_id" text NOT NULL,
	"batch_id" text NOT NULL,
	"lot" text NOT NULL,
	"expiry_date" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_cost" integer NOT NULL,
	CONSTRAINT "transit_tenant_id_proposal_id_batch_id_pk" PRIMARY KEY("tenant_id","proposal_id","batch_id"),
	CONSTRAINT "transit_positive" CHECK ("transit"."quantity">0)
);
--> statement-breakpoint
CREATE TABLE "app_user" (
	"uid" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"display_name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_tenant_id_proposal_id_proposal_tenant_id_id_fk" FOREIGN KEY ("tenant_id","proposal_id") REFERENCES "public"."proposal"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch" ADD CONSTRAINT "batch_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch" ADD CONSTRAINT "batch_tenant_id_facility_id_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","facility_id") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch" ADD CONSTRAINT "batch_tenant_id_medicine_id_medicine_tenant_id_id_fk" FOREIGN KEY ("tenant_id","medicine_id") REFERENCES "public"."medicine"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consumption" ADD CONSTRAINT "consumption_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consumption" ADD CONSTRAINT "consumption_tenant_id_facility_id_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","facility_id") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consumption" ADD CONSTRAINT "consumption_tenant_id_medicine_id_medicine_tenant_id_id_fk" FOREIGN KEY ("tenant_id","medicine_id") REFERENCES "public"."medicine"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility" ADD CONSTRAINT "facility_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility_access" ADD CONSTRAINT "facility_access_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility_access" ADD CONSTRAINT "facility_access_user_id_app_user_uid_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("uid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility_access" ADD CONSTRAINT "facility_access_tenant_id_facility_id_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","facility_id") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facility_access" ADD CONSTRAINT "facility_access_tenant_id_user_id_membership_tenant_id_user_id_fk" FOREIGN KEY ("tenant_id","user_id") REFERENCES "public"."membership"("tenant_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idempotency" ADD CONSTRAINT "idempotency_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicine" ADD CONSTRAINT "medicine_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_app_user_uid_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("uid") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_tenant_id_facility_id_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","facility_id") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_offer" ADD CONSTRAINT "supplier_offer_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_offer" ADD CONSTRAINT "supplier_offer_tenant_id_supplier_id_supplier_tenant_id_id_fk" FOREIGN KEY ("tenant_id","supplier_id") REFERENCES "public"."supplier"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_offer" ADD CONSTRAINT "supplier_offer_tenant_id_medicine_id_medicine_tenant_id_id_fk" FOREIGN KEY ("tenant_id","medicine_id") REFERENCES "public"."medicine"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal_line" ADD CONSTRAINT "proposal_line_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal_line" ADD CONSTRAINT "proposal_line_tenant_id_proposal_id_proposal_tenant_id_id_fk" FOREIGN KEY ("tenant_id","proposal_id") REFERENCES "public"."proposal"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal_line" ADD CONSTRAINT "proposal_line_tenant_id_batch_id_batch_tenant_id_id_fk" FOREIGN KEY ("tenant_id","batch_id") REFERENCES "public"."batch"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_tenant_id_donor_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","donor") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_tenant_id_receiver_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","receiver") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_tenant_id_medicine_id_medicine_tenant_id_id_fk" FOREIGN KEY ("tenant_id","medicine_id") REFERENCES "public"."medicine"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proposal" ADD CONSTRAINT "proposal_tenant_id_route_id_route_tenant_id_id_fk" FOREIGN KEY ("tenant_id","route_id") REFERENCES "public"."route"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_tenant_id_facility_id_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","facility_id") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_tenant_id_medicine_id_medicine_tenant_id_id_fk" FOREIGN KEY ("tenant_id","medicine_id") REFERENCES "public"."medicine"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route" ADD CONSTRAINT "route_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route" ADD CONSTRAINT "route_tenant_id_from_facility_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","from_facility") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route" ADD CONSTRAINT "route_tenant_id_to_facility_facility_tenant_id_id_fk" FOREIGN KEY ("tenant_id","to_facility") REFERENCES "public"."facility"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulation_run" ADD CONSTRAINT "simulation_run_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier" ADD CONSTRAINT "supplier_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transit" ADD CONSTRAINT "transit_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transit" ADD CONSTRAINT "transit_tenant_id_proposal_id_proposal_tenant_id_id_fk" FOREIGN KEY ("tenant_id","proposal_id") REFERENCES "public"."proposal"("tenant_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "distinct_approvers" ON "approval" USING btree ("tenant_id","proposal_id","actor");--> statement-breakpoint
CREATE INDEX "audit_tenant_time" ON "audit_event" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE INDEX "batch_scope_expiry" ON "batch" USING btree ("tenant_id","facility_id","medicine_id","expiry_date");--> statement-breakpoint
CREATE UNIQUE INDEX "consumption_daily" ON "consumption" USING btree ("tenant_id","facility_id","medicine_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "medicine_sku" ON "medicine" USING btree ("tenant_id","sku");--> statement-breakpoint
CREATE INDEX "proposal_status" ON "proposal" USING btree ("tenant_id","status");