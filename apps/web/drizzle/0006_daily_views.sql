CREATE TABLE "story_daily_views" (
	"story_id" text NOT NULL,
	"day" date NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "story_daily_views_story_id_day_pk" PRIMARY KEY("story_id","day")
);
--> statement-breakpoint
ALTER TABLE "story_daily_views" ADD CONSTRAINT "story_daily_views_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;