export type VideoStatus =
  | "Not processed"
  | "Processing"
  | "Clips ready"
  | "Posted";

export type ClipStatus = "Draft" | "Ready" | "Scheduled" | "Posted";

export interface Video {
  id: string;
  youtubeVideoId?: string;
  title: string;
  duration: string;
  durationSeconds?: number;
  uploadedAt: string;
  publishedAt?: string;
  views: string;
  status: VideoStatus;
  clips: number;
  accent: string;
  category: string;
  thumbnailUrl?: string | null;
  firstClipId?: string;
}

export interface Clip {
  id: string;
  title: string;
  source: string;
  duration: string;
  viralScore: number;
  hookScore: number;
  retentionScore: number;
  status: ClipStatus;
  createdAt: string;
  views: string;
  accent: string;
  platform: "TikTok" | "Instagram" | "YouTube" | "Multi";
  description?: string;
  hashtags?: string[];
  captionStyle?: string;
  videoUrl?: string | null;
}

export interface ScheduledItem {
  id: string;
  title: string;
  date: string;
  time: string;
  platform: "TikTok" | "Instagram" | "YouTube";
  accent: string;
}
