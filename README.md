# 🤖 YT Trend Agent

**Agentic workflow that:**
1. Fetches the top 5 most-viewed trending YouTube videos worldwide
2. Analyses each with Claude AI — generates summary, pros, cons, key insight
3. Writes a LinkedIn long-form post + Twitter/X thread
4. Auto-posts to both platforms on a daily cron schedule

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     YT TREND AGENT                          │
│                                                             │
│  ┌──────────┐    ┌───────────┐    ┌──────────────────────┐ │
│  │ YouTube  │───▶│  Claude   │───▶│  Social Publishers   │ │
│  │  API v3  │    │  Sonnet   │    │  LinkedIn · Twitter  │ │
│  │          │    │  AI Agent │    │                      │ │
│  │ Trending │    │           │    │  Posts API  API v2   │ │
│  │ Videos   │    │ Summary   │    │  ugcPosts   Thread   │ │
│  │ (top 5)  │    │ Pros/Cons │    │                      │ │
│  └──────────┘    │ Hashtags  │    └──────────────────────┘ │
│                  │ LI Post   │                             │
│                  │ TW Thread │    ┌──────────────────────┐ │
│                  └───────────┘    │  Cron Scheduler      │ │
│                                   │  (daily 9am UTC)     │ │
│                                   └──────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Set up credentials
```bash
cp .env.example .env
```
Edit `.env` with your API keys (see [Credentials Setup](#credentials-setup) below).

### 3. Test with dry run
```bash
DRY_RUN=true npm run dev
```
This runs the full workflow but **does not post** — prints previews instead.

### 4. Run once (post now)
```bash
npm run dev
```

### 5. Run on daily cron (9am UTC)
```bash
npm run run:cron
```

---

## Credentials Setup

### YouTube Data API v3
1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a project → Enable **YouTube Data API v3**
3. Create credentials → **API Key**
4. Add to `.env`: `YOUTUBE_API_KEY=your_key`

> **Free tier:** 10,000 quota units/day. This agent uses ~3 units per run. ✅

---

### Anthropic Claude API
1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Create API key
3. Add to `.env`: `ANTHROPIC_API_KEY=sk-ant-...`

---

### LinkedIn API
1. Go to [linkedin.com/developers](https://linkedin.com/developers) → Create App
2. Under **Products**, request access to:
   - ✅ **Share on LinkedIn**
   - ✅ **Sign In with LinkedIn using OpenID Connect**
3. Wait for approval (usually instant for Share on LinkedIn)
4. Under **Auth** tab → **OAuth 2.0 tools** → generate access token with scopes:
   - `w_member_social` (required to post)
   - `openid` + `profile` (required to get your person URN)
5. Get your person URN:
   ```bash
   curl -H "Authorization: Bearer YOUR_TOKEN" https://api.linkedin.com/v2/userinfo
   # Copy the "sub" field value
   ```
6. Add to `.env`:
   ```
   LINKEDIN_ACCESS_TOKEN=your_token
   LINKEDIN_PERSON_URN=urn:li:person:YOUR_SUB_VALUE
   ```

> ⚠️ LinkedIn access tokens expire in **60 days**. Set a calendar reminder to refresh.

---

### Twitter / X API v2
1. Go to [developer.x.com](https://developer.x.com) → Create project + app
2. Under **App Settings → User authentication settings**:
   - Enable **OAuth 1.0a**
   - Set permissions to **Read and Write**
   - Set callback URL to `http://localhost:3000` (placeholder)
3. Under **Keys and Tokens**, generate:
   - API Key + Secret
   - Access Token + Secret (with **Read and Write** permissions)
4. Add to `.env`:
   ```
   TWITTER_API_KEY=...
   TWITTER_API_SECRET=...
   TWITTER_ACCESS_TOKEN=...
   TWITTER_ACCESS_SECRET=...
   ```

> ⚠️ Free tier allows 1,500 tweets/month. This agent posts 7 tweets/day = 210/month. ✅

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `VIDEO_COUNT` | `5` | Number of trending videos to fetch |
| `CRON_SCHEDULE` | `0 9 * * *` | When to run (cron syntax, UTC) |
| `POST_TO` | `linkedin,twitter` | Which platforms to post to |
| `DRY_RUN` | `false` | Preview only — don't actually post |

---

## Deploy to a Server (run 24/7)

### Option A — Railway (easiest)
```bash
npm install -g railway
railway init
railway up
```
Add env vars in Railway dashboard.

### Option B — GitHub Actions (free)
Create `.github/workflows/daily.yml`:
```yaml
name: Daily YT Trend Post
on:
  schedule:
    - cron: "0 9 * * *"
  workflow_dispatch:

jobs:
  run:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: npm ci
      - run: npm run run:once
        env:
          YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
          LINKEDIN_ACCESS_TOKEN: ${{ secrets.LINKEDIN_ACCESS_TOKEN }}
          LINKEDIN_PERSON_URN: ${{ secrets.LINKEDIN_PERSON_URN }}
          TWITTER_API_KEY: ${{ secrets.TWITTER_API_KEY }}
          TWITTER_API_SECRET: ${{ secrets.TWITTER_API_SECRET }}
          TWITTER_ACCESS_TOKEN: ${{ secrets.TWITTER_ACCESS_TOKEN }}
          TWITTER_ACCESS_SECRET: ${{ secrets.TWITTER_ACCESS_SECRET }}
          POST_TO: "linkedin,twitter"
```
Add all secrets in GitHub repo → Settings → Secrets → Actions.

### Option C — VPS (Ubuntu)
```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install nodejs

# Clone and install
git clone your-repo && cd yt-agent
npm ci

# Run with PM2
npm install -g pm2
pm2 start "npm run run:cron" --name yt-agent
pm2 save && pm2 startup
```

---

## Output

Each run saves a JSON report in `./logs/report-YYYY-MM-DD.json` with:
- Full video metadata + analysis
- Generated LinkedIn post
- Generated Twitter thread
- Publish results (post IDs and URLs)

---

## Cost estimate

| Service | Cost |
|---|---|
| YouTube Data API | Free (quota: 10k units/day) |
| Claude Sonnet (per run) | ~$0.02–0.05 |
| LinkedIn API | Free |
| Twitter API | Free tier (1500 tweets/month) |
| **Total per day** | **~$0.02–0.05** |
