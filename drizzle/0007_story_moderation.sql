ALTER TABLE "stories" ADD COLUMN "moderation" text DEFAULT 'approved' NOT NULL;--> statement-breakpoint
ALTER TABLE "stories" ADD COLUMN "moderation_note" text;--> statement-breakpoint
ALTER TABLE "stories" ADD CONSTRAINT "stories_moderation_check" CHECK ("stories"."moderation" in ('pending','approved','rejected'));