CREATE SEQUENCE "reservation_number_seq" START WITH 1 INCREMENT BY 1 NO CYCLE;
--> statement-breakpoint
CREATE FUNCTION "next_reservation_id"() RETURNS text
LANGUAGE sql
AS $$
  SELECT 'RSV-' || lpad(n::text, greatest(4, length(n::text)), '0')
  FROM (SELECT nextval('reservation_number_seq') AS n) AS s
$$;
--> statement-breakpoint
ALTER TABLE "reservations"
  ADD CONSTRAINT "reservations_no_time_overlap"
  EXCLUDE USING gist (tstzrange("start_at", "end_at", '[)') WITH &&)
  WHERE ("status" <> 'cancelled');
