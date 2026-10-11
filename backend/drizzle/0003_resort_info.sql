CREATE TABLE "resort_info" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"maps_url" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resort_info_singleton" CHECK ("resort_info"."id" = 1)
);

--> statement-breakpoint
INSERT INTO "resort_info" ("id", "maps_url") VALUES (1, '')
ON CONFLICT ("id") DO NOTHING;
