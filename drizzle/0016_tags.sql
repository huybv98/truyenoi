CREATE TABLE "story_tags" (
	"story_id" text NOT NULL,
	"tag_slug" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "story_tags_story_id_tag_slug_pk" PRIMARY KEY("story_id","tag_slug")
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "story_tags" ADD CONSTRAINT "story_tags_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_tags" ADD CONSTRAINT "story_tags_tag_slug_tags_slug_fk" FOREIGN KEY ("tag_slug") REFERENCES "public"."tags"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "story_tags_tag_slug_index" ON "story_tags" USING btree ("tag_slug");