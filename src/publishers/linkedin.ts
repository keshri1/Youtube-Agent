import axios from "axios";
import type { PublishResult } from "../types/index.js";

/**
 * Publish a text post to LinkedIn via the Posts API (v2).
 * Requires: LINKEDIN_ACCESS_TOKEN, LINKEDIN_PERSON_URN
 *
 * Setup steps:
 * 1. Create app at linkedin.com/developers
 * 2. Add products: "Share on LinkedIn" + "Sign In with LinkedIn using OpenID Connect"
 * 3. Generate access token from OAuth tools in the developer portal
 * 4. Get your person URN: GET https://api.linkedin.com/v2/userinfo
 *    → use the "sub" field as your person ID → urn:li:person:{sub}
 */
export async function postToLinkedIn(text: string): Promise<PublishResult> {
  const token = process.env.LINKEDIN_ACCESS_TOKEN;
  const personUrn = process.env.LINKEDIN_PERSON_URN;

  if (!token || !personUrn) {
    return {
      platform: "linkedin",
      success: false,
      error: "Missing LINKEDIN_ACCESS_TOKEN or LINKEDIN_PERSON_URN",
    };
  }

  if (process.env.DRY_RUN === "true") {
    console.log("\n[LinkedIn DRY RUN] Would post:");
    console.log("─".repeat(60));
    console.log(text);
    console.log("─".repeat(60));
    return { platform: "linkedin", success: true, postId: "dry-run" };
  }

  try {
    const payload = {
      author: personUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    };

    const response = await axios.post(
      "https://api.linkedin.com/v2/ugcPosts",
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "X-Restli-Protocol-Version": "2.0.0",
          "Content-Type": "application/json",
          "LinkedIn-Version": "202401",
        },
      }
    );

    const postId = response.headers["x-restli-id"] as string ?? "";
    const url = postId
      ? `https://www.linkedin.com/feed/update/${encodeURIComponent(postId)}`
      : undefined;

    console.log(`[LinkedIn] ✅ Posted successfully — ${postId}`);
    return { platform: "linkedin", success: true, postId, url };
  } catch (err: unknown) {
    const error = err as { response?: { data?: unknown; status?: number }; message?: string };
    const msg = JSON.stringify(error.response?.data ?? error.message ?? "Unknown error");
    console.error(`[LinkedIn] ❌ Post failed: ${msg}`);
    return { platform: "linkedin", success: false, error: msg };
  }
}
