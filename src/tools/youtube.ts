import axios from "axios";
import type { YouTubeVideo } from "../types/index.js";

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

function parseDuration(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "unknown";
  const h = match[1] ? `${match[1]}h ` : "";
  const m = match[2] ? `${match[2]}m ` : "";
  const s = match[3] ? `${match[3]}s` : "";
  return `${h}${m}${s}`.trim();
}

/**
 * Fetch the top N most-viewed trending videos globally from YouTube.
 * Uses videos.list with chart=mostPopular (worldwide, all categories).
 * Note: YouTube retired the explicit "Trending" tab in July 2025 —
 * chart=mostPopular from the Data API returns the same globally popular videos.
 */
export async function fetchTrendingVideos(count: number = 5): Promise<YouTubeVideo[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) throw new Error("YOUTUBE_API_KEY not set");

  // Step 1: Get top N video IDs with basic snippet
  const listRes = await axios.get(`${YOUTUBE_API_BASE}/videos`, {
    params: {
      part: "snippet,statistics,contentDetails",
      chart: "mostPopular",
      regionCode: "US",          // US = broadest global trending signal
      maxResults: Math.max(count, 10), // fetch more, sort by views, return top N
      key: apiKey,
    },
  });

  const items = listRes.data.items as Record<string, unknown>[];
  if (!items?.length) throw new Error("No trending videos returned from YouTube API");

  // Sort by view count descending, take top N
  const sorted = items
    .map((item) => {
      const snippet = item.snippet as Record<string, unknown>;
      const stats = item.statistics as Record<string, string>;
      const details = item.contentDetails as Record<string, string>;
      const thumbs = snippet.thumbnails as Record<string, { url: string }>;

      return {
        id: item.id as string,
        title: snippet.title as string,
        channelTitle: snippet.channelTitle as string,
        description: ((snippet.description as string) ?? "").slice(0, 500),
        viewCount: parseInt(stats.viewCount ?? "0", 10),
        likeCount: parseInt(stats.likeCount ?? "0", 10),
        commentCount: parseInt(stats.commentCount ?? "0", 10),
        publishedAt: snippet.publishedAt as string,
        duration: parseDuration(details.duration ?? ""),
        thumbnailUrl: thumbs?.high?.url ?? thumbs?.default?.url ?? "",
        url: `https://www.youtube.com/watch?v=${item.id as string}`,
        categoryId: snippet.categoryId as string,
        tags: (snippet.tags as string[]) ?? [],
      } satisfies YouTubeVideo;
    })
    .sort((a, b) => b.viewCount - a.viewCount)
    .slice(0, count);

  console.log(`[YouTube] Fetched ${sorted.length} trending videos`);
  sorted.forEach((v, i) =>
    console.log(`  ${i + 1}. "${v.title}" — ${v.viewCount.toLocaleString()} views`)
  );

  return sorted;
}
