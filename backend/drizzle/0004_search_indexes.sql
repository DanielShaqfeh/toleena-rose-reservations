CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX "reservations_type_date_idx" ON "reservations" USING btree ("type","date");--> statement-breakpoint
CREATE INDEX "reservations_client_name_trgm_idx" ON "reservations" USING gin ("client_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "reservations_client_phone_trgm_idx" ON "reservations" USING gin ("client_phone" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "reservations_id_trgm_idx" ON "reservations" USING gin ("id" gin_trgm_ops);