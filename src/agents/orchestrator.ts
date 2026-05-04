import { fetchTrendingVideos } from "../tools/youtube.js";
import { runAnalysis } from "./analyser.js";
import { postToLinkedIn } from "../publishers/linkedin.js";
import { postTwitterThread } from "../publishers/twitter.js";
import { saveReport, loadLastReport } from "../tools/storage.js";
import type { AgentState, PublishResult, DigestReport } from "../types/index.js";

/**
 * The main agentic workflow orchestrator.
 *
 * Steps:
 *   1. FETCHING    — Pull top 5 trending YouTube videos via YouTube Data API
 *   2. ANALYSING   — Run Claude analysis (summary, pros, cons) on each video in parallel
 *   3. FORMATTING  — Claude generates LinkedIn post + Twitter thread from all analyses
 *   4. PUBLISHING  — Post to LinkedIn and/or Twitter based on POST_TO config
 *   5. DONE        — Save report to disk, print summary
 */
export async function runWorkflow(): Promise<AgentState> {
  const state: AgentState = {
    step: "idle",
    startedAt: new Date().toISOString(),
  };

  const platforms = (process.env.POST_TO ?? "linkedin,twitter")
    .split(",")
    .map((p) => p.trim().toLowerCase()) as ("linkedin" | "twitter")[];

  const videoCount = parseInt(process.env.VIDEO_COUNT ?? "5", 10);

  console.log("\n" + "═".repeat(60));
  console.log("  🤖  YT TREND AGENT — Starting workflow");
  console.log(`  📅  ${state.startedAt}`);
  console.log(`  📺  Videos to fetch: ${videoCount}`);
  console.log(`  📢  Posting to: ${platforms.join(", ")}`);
  console.log(`  🧪  Dry run: ${process.env.DRY_RUN === "true" ? "YES" : "NO"}`);
  console.log("═".repeat(60) + "\n");

  // ── STEP 1: FETCH ─────────────────────────────────────────
  state.step = "fetching";
  console.log("📺 Step 1/4: Fetching trending YouTube videos...");

  let videos;
  try {
    videos = await fetchTrendingVideos(videoCount);
  } catch (err) {
    state.step = "error";
    state.error = `YouTube fetch failed: ${(err as Error).message}`;
    console.error(`❌ ${state.error}`);
    return state;
  }

  // ── STEP 2 & 3: ANALYSE + FORMAT ─────────────────────────
  state.step = "analysing";
  console.log("\n🧠 Step 2/4: Analysing videos with Claude AI...");

  let report: DigestReport;
  try {
    report = await runAnalysis(videos);
    state.report = report;
  } catch (err) {
    state.step = "error";
    state.error = `Analysis failed: ${(err as Error).message}`;
    console.error(`❌ ${state.error}`);
    return state;
  }

  // Print preview
  console.log("\n" + "─".repeat(60));
  console.log("📋 DIGEST PREVIEW");
  console.log("─".repeat(60));
  report.videos.forEach((v, i) => {
    console.log(`\n${i + 1}. ${v.video.title}`);
    console.log(`   📊 ${v.video.viewCount.toLocaleString()} views | ${v.video.duration}`);
    console.log(`   💡 ${v.keyInsight}`);
    console.log(`   ✅ Pros: ${v.pros.slice(0, 2).join(" | ")}`);
    console.log(`   ⚠️  Cons: ${v.cons[0]}`);
  });
  console.log("\n📄 LinkedIn post preview:");
  console.log(report.linkedinPost.slice(0, 300) + "...");
  console.log("\n🐦 Twitter thread preview:");
  report.twitterThread.forEach((t, i) =>
    console.log(`  [${i + 1}] ${t.slice(0, 80)}${t.length > 80 ? "..." : ""}`)
  );
  console.log("─".repeat(60));

  // ── STEP 4: PUBLISH ───────────────────────────────────────
  state.step = "publishing";
  console.log("\n📢 Step 4/4: Publishing to social platforms...");

  const publishResults: PublishResult[] = [];

  if (platforms.includes("linkedin")) {
    const result = await postToLinkedIn(report.linkedinPost);
    publishResults.push(result);
  }

  if (platforms.includes("twitter")) {
    const result = await postTwitterThread(report.twitterThread);
    publishResults.push(result);
  }

  state.publishResults = publishResults;

  // ── DONE ─────────────────────────────────────────────────
  state.step = "done";
  state.completedAt = new Date().toISOString();

  await saveReport(report, publishResults);

  console.log("\n" + "═".repeat(60));
  console.log("  ✅  WORKFLOW COMPLETE");
  publishResults.forEach((r) => {
    const icon = r.success ? "✅" : "❌";
    const detail = r.success ? (r.url ?? r.postId) : r.error;
    console.log(`  ${icon}  ${r.platform.toUpperCase()} — ${detail}`);
  });
  console.log(`  ⏱️  Duration: ${
    ((new Date(state.completedAt).getTime() - new Date(state.startedAt!).getTime()) / 1000).toFixed(1)
  }s`);
  console.log("═".repeat(60) + "\n");

  return state;
}
