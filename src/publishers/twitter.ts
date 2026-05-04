import axios from "axios";
import crypto from "crypto";
import type { PublishResult } from "../types/index.js";

// ── OAuth 1.0a signature generation ─────────────────────────
function generateOAuthHeader(method: string, url: string, body: string): string {
  const apiKey = process.env.TWITTER_API_KEY!;
  const apiSecret = process.env.TWITTER_API_SECRET!;
  const accessToken = process.env.TWITTER_ACCESS_TOKEN!;
  const accessSecret = process.env.TWITTER_ACCESS_SECRET!;

  const oauthParams: Record<string, string> = {
    oauth_consumer_key: apiKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: accessToken,
    oauth_version: "1.0",
  };

  // Build parameter string (must include body params for POST)
  const bodyParams: Record<string, string> = {};
  try {
    const parsed = JSON.parse(body);
    Object.assign(bodyParams, parsed);
  } catch {
    // not JSON body
  }

  const allParams = { ...oauthParams, ...bodyParams };
  const paramString = Object.keys(allParams)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(allParams[k])}`)
    .join("&");

  const baseString = [
    method.toUpperCase(),
    encodeURIComponent(url),
    encodeURIComponent(paramString),
  ].join("&");

  const signingKey = `${encodeURIComponent(apiSecret)}&${encodeURIComponent(accessSecret)}`;
  const signature = crypto
    .createHmac("sha1", signingKey)
    .update(baseString)
    .digest("base64");

  oauthParams["oauth_signature"] = signature;

  return (
    "OAuth " +
    Object.keys(oauthParams)
      .map((k) => `${encodeURIComponent(k)}="${encodeURIComponent(oauthParams[k])}"`)
      .join(", ")
  );
}

/**
 * Post a single tweet via X API v2.
 * Returns the tweet ID on success.
 */
async function postTweet(text: string, replyToId?: string): Promise<string> {
  const url = "https://api.twitter.com/2/tweets";
  const body: Record<string, unknown> = { text };
  if (replyToId) {
    body.reply = { in_reply_to_tweet_id: replyToId };
  }

  const bodyStr = JSON.stringify(body);
  const authHeader = generateOAuthHeader("POST", url, bodyStr);

  const response = await axios.post(url, body, {
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json",
    },
    timeout: 15_000,
  });

  return response.data.data.id as string;
}

/**
 * Post a full thread of tweets.
 * Each tweet replies to the previous one.
 *
 * Setup:
 * 1. Create app at developer.x.com → Project → App
 * 2. Set App Permissions to "Read and Write"
 * 3. Generate Access Token + Secret (with write permissions)
 * 4. Store all 4 credentials in .env
 */
export async function postTwitterThread(tweets: string[]): Promise<PublishResult> {
  const required = [
    "TWITTER_API_KEY",
    "TWITTER_API_SECRET",
    "TWITTER_ACCESS_TOKEN",
    "TWITTER_ACCESS_SECRET",
  ];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length) {
    return {
      platform: "twitter",
      success: false,
      error: `Missing env vars: ${missing.join(", ")}`,
    };
  }

  if (process.env.DRY_RUN === "true") {
    console.log("\n[Twitter DRY RUN] Would post thread:");
    tweets.forEach((t, i) => {
      console.log(`  Tweet ${i + 1} (${t.length} chars): ${t.slice(0, 80)}...`);
    });
    return { platform: "twitter", success: true, postId: "dry-run" };
  }

  try {
    let lastId: string | undefined;
    const postedIds: string[] = [];

    for (let i = 0; i < tweets.length; i++) {
      const tweet = tweets[i];
      if (tweet.length > 280) {
        console.warn(`[Twitter] Tweet ${i + 1} exceeds 280 chars (${tweet.length}), truncating`);
      }
      const truncated = tweet.slice(0, 280);
      const id = await postTweet(truncated, lastId);
      postedIds.push(id);
      lastId = id;
      console.log(`[Twitter] ✅ Tweet ${i + 1}/${tweets.length} posted — ${id}`);

      // Small delay between tweets to avoid rate limiting
      if (i < tweets.length - 1) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }

    const firstId = postedIds[0];
    return {
      platform: "twitter",
      success: true,
      postId: firstId,
      url: `https://x.com/i/web/status/${firstId}`,
    };
  } catch (err: unknown) {
    const error = err as { response?: { data?: unknown; status?: number }; message?: string };
    const msg = JSON.stringify(error.response?.data ?? error.message ?? "Unknown error");
    console.error(`[Twitter] ❌ Post failed: ${msg}`);
    return { platform: "twitter", success: false, error: msg };
  }
}
