CREATE TABLE "author_applications" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"pen_name" text NOT NULL,
	"intro" text NOT NULL,
	"sample_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" text,
	CONSTRAINT "author_applications_status_check" CHECK ("author_applications"."status" in ('pending','approved','rejected'))
);
--> statement-breakpoint
ALTER TABLE "author_applications" ADD CONSTRAINT "author_applications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "author_applications" ADD CONSTRAINT "author_applications_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "author_applications_one_pending" ON "author_applications" USING btree ("user_id") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "author_applications_user_id_created_at_index" ON "author_applications" USING btree ("user_id","created_at");