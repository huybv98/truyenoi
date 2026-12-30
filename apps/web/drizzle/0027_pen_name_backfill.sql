-- Authors approved before approval started copying the pen name: take it from their latest approved application.
UPDATE "user" SET "author_name" = a."pen_name"
FROM (
  SELECT DISTINCT ON ("user_id") "user_id", btrim(regexp_replace(normalize("pen_name", NFC), '\s+', ' ', 'g')) AS "pen_name"
  FROM "author_applications" WHERE "status" = 'approved' ORDER BY "user_id", "decided_at" DESC NULLS LAST
) a
WHERE a."user_id" = "user"."id" AND "user"."author_name" IS NULL;
