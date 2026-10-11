INSERT INTO "package_settings" ("type", "label", "active", "regular_price", "weekend_price", "entry_time", "exit_time", "exit_next_day") VALUES
  ('morning', 'صباحية', true, 150, 180, '11:00 AM', '8:00 PM', false),
  ('night', 'مسائية', true, 140, 160, '11:00 PM', '8:00 AM', true),
  ('fullDay', 'يوم مع مبيت', true, 190, 220, '11:00 AM', '8:00 AM', true),
  ('party', 'حفلة خاصة', true, 360, 360, NULL, NULL, false),
  ('eidAdha', 'عيد الأضحى', true, 240, 240, '9:00 AM', '12:00 AM', false)
ON CONFLICT ("type") DO NOTHING;
--> statement-breakpoint
INSERT INTO "discount_settings" ("id", "months", "amount") VALUES (1, ARRAY[4, 5, 9, 10], 30)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "guard_info" ("id", "name", "phone") VALUES (1, '', '')
ON CONFLICT ("id") DO NOTHING;
