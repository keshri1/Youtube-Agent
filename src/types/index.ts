export interface YouTubeVideo {
  id: string;
  title: string;
  channelTitle: string;
  description: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  publishedAt: string;
  duration: string;          // ISO 8601 e.g. PT4M13S
  thumbnailUrl: string;
  url: string;
  categoryId: string;
  tags: string[];
}

export interface VideoAnalysis {
  video: YouTubeVideo;
  summary: string;           // 3-4 sentence neutral summary
  pros: string[];            // 3-5 bullet points
  cons: string[];            // 2-4 bullet points
  sentiment: "positive" | "mixed" | "controversial";
  keyInsight: string;        // one-liner hook for social post
  hashtags: string[];        // 5-7 relevant hashtags
}

export interface DigestReport {
  generatedAt: string;
  videos: VideoAnalysis[];
  linkedinPost: string;      // formatted for LinkedIn (long-form)
  twitterThread: string[];   // array of tweets (thread)
}

export interface PublishResult {
  platform: "linkedin" | "twitter";
  success: boolean;
  postId?: string;
  url?: string;
  error?: string;
}

export interface AgentState {
  step: "idle" | "fetching" | "analysing" | "formatting" | "publishing" | "done" | "error";
  report?: DigestReport;
  publishResults?: PublishResult[];
  error?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface AgentTool {
  name: string;
  description: string;
  execute: (input: unknown) => Promise<unknown>;
}
