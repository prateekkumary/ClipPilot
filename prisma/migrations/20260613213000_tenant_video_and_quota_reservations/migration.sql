DROP INDEX "Video_youtubeVideoId_key";

CREATE UNIQUE INDEX "Video_workspaceId_youtubeVideoId_key"
ON "Video"("workspaceId", "youtubeVideoId");

ALTER TABLE "BillingPlan"
ADD COLUMN "reservedClips" INTEGER NOT NULL DEFAULT 0;
