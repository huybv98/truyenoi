ALTER TABLE "chapters" DROP CONSTRAINT "chapters_status_check";--> statement-breakpoint
ALTER TABLE "chapters" ADD COLUMN "scheduled_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "chapters_status_scheduled_at_index" ON "chapters" USING btree ("status","scheduled_at");--> statement-breakpoint
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_status_check" CHECK ("chapters"."status" in ('draft','published','scheduled'));