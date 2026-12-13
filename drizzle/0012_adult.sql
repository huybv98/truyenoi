ALTER TABLE "stories" ADD COLUMN "adult" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "show_adult" boolean DEFAULT false NOT NULL;