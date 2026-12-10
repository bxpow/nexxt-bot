# Nexxt — Telegram bot + Mini App

Finds viral crypto and meme posts on X. Runs on demo data until a TwitterAPI.io key is added.

## What's inside
- `api/telegram.js` — the bot (commands below)
- `api/feed.js` — data for the Mini App (only members of your group can use it)
- `api/digest.js` — daily digest, sent automatically at 09:00 Lagos time (08:00 UTC, set in `vercel.json`)
- `api/setup.js` — one-time link that connects the bot to your deployment
- `public/index.html` — the Mini App (the Nexxt screen, inside Telegram)
- `lib/` — scoring, data source (demo or live), Telegram helpers

## Bot commands
| Command | What it does |
|---|---|
| `/top` | Top posts now. Add `crypto`, `memes`, `24h`, `7d`, `30d` — e.g. `/top memes 24h` |
| `/find words` | Search — e.g. `/find airdrop 24h` |
| `/outliers` | Small accounts whose post beat their whole follower count |
| `/digest` | Today's digest on demand |
| `/app` | Button to open the full Nexxt Mini App |
| `/id` | Shows the chat's ID (needed for setup) |

In a private chat with the bot, typing any word searches for it.

## Setup (about 15 minutes)

### 1. Create the bot
1. In Telegram, message **@BotFather** → `/newbot` → pick a name and a username ending in `bot`.
2. Copy the **token** it gives you. Keep it private — never post it in a chat.

### 2. Deploy to Vercel
1. Put this folder in a GitHub repo and import it at vercel.com → **Add New → Project**. No build settings needed.
2. In the project → **Settings → Environment Variables**, add:

| Name | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | the token from BotFather |
| `BOT_USERNAME` | your bot's username, without `@` |
| `TELEGRAM_WEBHOOK_SECRET` | any long random string (letters, numbers, `_` and `-` only) |
| `SETUP_SECRET` | another random string |
| `CRON_SECRET` | another random string |

3. **Redeploy** so the variables take effect.

### 3. Connect the bot
Open `https://YOUR-PROJECT.vercel.app/api/setup?secret=YOUR_SETUP_SECRET` in a browser.
You should see **✅ Nexxt bot is connected.**

### 4. Turn on the Mini App link for groups
In @BotFather → `/mybots` → your bot → **Bot Settings → Configure Mini App** → enable it and set the URL to
`https://YOUR-PROJECT.vercel.app/`. (In private chats the bot's **Nexxt** menu button already works.)

### 5. Lock it to your group
1. Add the bot to your Telegram group and send `/id`.
2. In Vercel add `ALLOWED_CHAT_IDS` = that ID (e.g. `-1001234567890`). Several groups: separate with commas.
3. Redeploy. Now only that group — and its members, in private chats and in the Mini App — can use Nexxt.

Until `ALLOWED_CHAT_IDS` is set, anyone who finds the bot can use it, so do this right away.

### 6. Go live with real X data
1. Sign up at twitterapi.io and copy your API key.
2. In Vercel add `TWITTERAPI_KEY` = the key, then redeploy.

The bot and the Mini App switch from "Demo data" to "Live" automatically.
Search costs about $0.15 per 1,000 posts returned. Each search fetches up to 60 posts, and the same
search is reused for 15 minutes, so a group running ~20 searches a day plus the digest stays around $5–10 a month.

## Optional settings
| Name | Default | What it does |
|---|---|---|
| `DIGEST_CHAT_IDS` | same as `ALLOWED_CHAT_IDS` | where the daily digest is posted |
| `DIGEST_HOURS` | `24` | how far back the digest looks |
| `MINI_APP_URL` | your Vercel URL | serve the Mini App from somewhere else |

To change what counts as "crypto" or "memes" in live mode, edit `NICHE_QUERIES` in `lib/source.js`.
To change the digest time, edit the cron schedule in `vercel.json` (it's in UTC).
