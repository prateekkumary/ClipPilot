DROP INDEX "YouTubeChannel_youtubeChannelId_key";

CREATE UNIQUE INDEX "YouTubeChannel_workspaceId_youtubeChannelId_key"
ON "YouTubeChannel"("workspaceId", "youtubeChannelId");

ALTER TABLE "GenerationJob"
ADD COLUMN "options" JSONB;
