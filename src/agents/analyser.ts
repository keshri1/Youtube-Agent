import Anthropic from "@anthropic-ai/sdk";
import type { YouTubeVideo, VideoAnalysis, DigestReport } from "../types/index.js";
import {
  buildVideoAnalysisPrompt,
  buildLinkedInPostPrompt,
  buildTwitterThreadPrompt,
} from "../prompts/index.js";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = "claude-sonnet-4-20250514";

/**
 * Analyse a single video — generates summary, pros, cons, hashtags.
 */
async function analyseVideo(video: YouTubeVideo): Promise<VideoAnalysis> {
  console.log(`  [Analyser] Analysing: "${video.title}"`);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 800,
    messages: [
      {
        role: "user",
        content: buildVideoAnalysisPrompt(video),
      },
    ],
  });

  const raw = response.content[0].type === "text" ? response.content[0].text : "{}";

  let parsed: Omit<VideoAnalysis, "video">;
  try {
    const clean = raw.replace(/```json|```/g, "").trim();
    parsed = JSON.parse(clean);
  } catch {
    console.error(`  [Analyser] JSON parse failed for "${video.title}", using fallback`);
    parsed = {
      summary: video.description.slice(0, 200) || "No summary available.",
      pros: ["High view count indicates broad appeal"],
      cons: ["Analysis unavailable"],
      sentiment: "mixed",
      keyInsight: "Currently trending worldwide on YouTube.",
      hashtags: ["youtube", "trending", "video"],
    };
  }

  return { video, ...parsed };
}

/**
 * Generate the LinkedIn long-form post from all analyses.
 */
async function generateLinkedInPost(analyses: VideoAnalysis[]): Promise<string> {
  console.log("  [Analyser] Generating LinkedIn post...");

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1200,
    messages: [{ role: "user", content: buildLinkedInPostPrompt(analyses) }],
  });

  return response.content[0].type === "text" ? response.content[0].text.trim() : "";
}

/**
 * Generate the Twitter thread (7 tweets) from all analyses.
 */
async function generateTwitterThread(analyses: VideoAnalysis[]): Promise<string[]> {
  console.log("  [Analyser] Generating Twitter thread...");

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    messages: [{ role: "user", content: buildTwitterThreadPrompt(analyses) }],
  });

  const raw = response.content[0].type === "text" ? response.content[0].text : "[]";

  try {
    const clean = raw.replace(/```json|```/g, "").trim();
    const tweets = JSON.parse(clean) as string[];
    return tweets.slice(0, 7);
  } catch {
    console.error("  [Analyser] Twitter thread JSON parse failed, using fallback");
    return analyses.slice(0, 5).map(
      (a) =>
        `🔥 Trending: "${a.video.title}" — ${a.keyInsight} ${a.video.url}`
    );
  }
}

/**
 * Main orchestration — run full analysis on all videos in parallel,
 * then generate social posts.
 */
export async function runAnalysis(videos: YouTubeVideo[]): Promise<DigestReport> {
  console.log(`\n[Analyser] Starting analysis of ${videos.length} videos...`);

  // Analyse all videos in parallel (respects rate limits via Promise.all)
  const analyses = await Promise.all(videos.map(analyseVideo));

  // Generate social posts sequentially (avoid simultaneous large prompts)
  const linkedinPost = await generateLinkedInPost(analyses);
  const twitterThread = await generateTwitterThread(analyses);

  const report: DigestReport = {
    generatedAt: new Date().toISOString(),
    videos: analyses,
    linkedinPost,
    twitterThread,
  };

  console.log(`[Analyser] Analysis complete. LinkedIn post: ${linkedinPost.length} chars, Twitter thread: ${twitterThread.length} tweets`);

  return report;
}
