import type { YouTubeVideo, VideoAnalysis, DigestReport } from "../types/index.js";

export function buildVideoAnalysisPrompt(video: YouTubeVideo): string {
  return `You are an expert content analyst. Analyse this YouTube video and produce a structured evaluation.

VIDEO DETAILS:
- Title: ${video.title}
- Channel: ${video.channelTitle}
- Views: ${video.viewCount.toLocaleString()}
- Likes: ${video.likeCount.toLocaleString()}
- Comments: ${video.commentCount.toLocaleString()}
- Duration: ${video.duration}
- Published: ${video.publishedAt}
- Description: ${video.description}
- URL: ${video.url}
- Tags: ${video.tags.slice(0, 10).join(", ")}

INSTRUCTIONS:
Return a JSON object with EXACTLY these fields:
{
  "summary": "3-4 sentence neutral summary of what the video is about and why it's trending",
  "pros": ["array", "of", "3-5", "genuine", "strengths or positive aspects"],
  "cons": ["array", "of", "2-4", "genuine", "weaknesses, concerns, or criticisms"],
  "sentiment": "positive | mixed | controversial",
  "keyInsight": "One punchy sentence (max 15 words) capturing the most interesting thing about this video's viral success",
  "hashtags": ["array", "of", "5-7", "relevant", "hashtags", "without", "#"]
}

Rules:
- Be honest and balanced — do not hype or denigrate
- Pros/cons must be specific to THIS video, not generic
- Hashtags should be topically relevant, not just "#viral" or "#youtube"
- Return ONLY the JSON object, no preamble or markdown fences`;
}

export function buildLinkedInPostPrompt(analyses: VideoAnalysis[]): string {
  const videoList = analyses
    .map(
      (a, i) =>
        `${i + 1}. "${a.video.title}" (${a.video.viewCount.toLocaleString()} views)
   Summary: ${a.summary}
   Key insight: ${a.keyInsight}
   Pros: ${a.pros.join(" | ")}
   Cons: ${a.cons.join(" | ")}
   URL: ${a.video.url}`
    )
    .join("\n\n");

  return `You are a professional tech/media content writer crafting a LinkedIn post.

Here are today's top 5 trending YouTube videos worldwide:

${videoList}

Write a compelling LinkedIn post (500-900 characters) that:
1. Opens with a hook that makes professionals stop scrolling
2. Briefly covers all 5 videos with a 1-2 line take on each
3. Adds a professional angle — what does the trending content reveal about culture/tech/business?
4. Ends with a thought-provoking question to drive engagement
5. Includes 5-7 relevant hashtags at the end

Tone: Insightful, professional, slightly opinionated — NOT corporate fluff.
Return ONLY the post text. No JSON. No markdown fences. Just the post.`;
}

export function buildTwitterThreadPrompt(analyses: VideoAnalysis[]): string {
  const videoList = analyses
    .map(
      (a, i) =>
        `${i + 1}. "${a.video.title}" — ${a.video.viewCount.toLocaleString()} views
   Key insight: ${a.keyInsight}
   Top pro: ${a.pros[0]}
   Top concern: ${a.cons[0]}
   URL: ${a.video.url}`
    )
    .join("\n\n");

  return `You are writing a Twitter/X thread about today's top 5 trending YouTube videos globally.

Videos:
${videoList}

Write a Twitter thread of EXACTLY 7 tweets:
- Tweet 1: Hook tweet (< 260 chars) — grab attention, tease the thread
- Tweets 2-6: One tweet per video (< 260 chars each) — title, key insight, pro, con, URL
- Tweet 7: Closing take (< 260 chars) — broader cultural/tech observation + 4-5 hashtags

Rules:
- Each tweet must be under 260 characters
- Tweet 2-6 must include the video URL
- Do NOT number the tweets
- Make each tweet standalone interesting, not just "see tweet 1"
- Return a JSON array of 7 strings: ["tweet1", "tweet2", ..., "tweet7"]
- Return ONLY the JSON array, no markdown fences`;
}
