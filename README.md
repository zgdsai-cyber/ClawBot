# ClawBot

AI personal assistant powered by [ZeroClaw](https://github.com/zeroclaw-labs/zeroclaw) + Groq, with a Telegram bot and a web chat UI.

```
Railway (backend gateway)  ←──ws/chat──→  Vercel (Next.js chat UI)
        ↕
  Telegram Bot
```

---

## Architecture

| Layer | Platform | What it does |
|-------|----------|--------------|
| **Backend** | Railway | Runs `zeroclaw gateway` in Docker; handles Groq LLM calls, Telegram bot, WebSocket chat |
| **Web UI** | Vercel | Next.js app — connects to backend via WebSocket `/ws/chat` |
| **Telegram** | Telegram API | Bot channel inside the same backend container |

---

## 1 — Deploy the Backend to Railway

### Prerequisites
- [Railway CLI](https://docs.railway.app/develop/cli) installed and logged in (`railway login`)
- A [Groq API key](https://console.groq.com/)
- A Telegram bot token from [@BotFather](https://t.me/BotFather)

### Steps

```bash
# Clone this repo and enter it
git clone https://github.com/zgdsai-cyber/ClawBot.git
cd ClawBot

# Initialise a new Railway project
railway init

# Deploy (Railway detects railway.json automatically)
railway up
```

### Required Environment Variables (set in Railway dashboard → Variables)

| Variable | Description |
|----------|-------------|
| `GROQ_API_KEY` | Your Groq API key (e.g. `gsk_...`) |
| `PROVIDER` | Set to `groq` |
| `TELEGRAM_BOT_TOKEN` | Token from @BotFather |
| `TELEGRAM_ALLOWED_USERS` | Comma-separated Telegram usernames or IDs (e.g. `alice,123456789`) |
| `PORT` | Leave unset — Railway injects this automatically |

Optional:

| Variable | Description |
|----------|-------------|
| `ZEROCLAW_MODEL` | Override model (default: `llama-3.3-70b-versatile`) |

### Telegram Webhook

After deploying, register your bot's webhook so Telegram pushes messages to the backend:

```bash
RAILWAY_URL=https://YOUR-PROJECT.up.railway.app
BOT_TOKEN=YOUR_BOT_TOKEN

curl "https://api.telegram.org/bot${BOT_TOKEN}/setWebhook?url=${RAILWAY_URL}/webhook"
```

> The backend gateway listens on `/webhook` for Telegram updates automatically.

---

## 2 — Deploy the Web UI to Vercel

### Prerequisites
- [Vercel CLI](https://vercel.com/docs/cli) or import via Vercel dashboard

### Deploy via CLI

```bash
cd web
npm install
vercel deploy --prod
```

### Environment Variables (set in Vercel dashboard → Settings → Environment Variables)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_ZEROCLAW_URL` | Your Railway backend URL e.g. `https://YOUR-PROJECT.up.railway.app` |

> **Note:** Because the chat uses a WebSocket, Vercel's Edge Network proxies it automatically — just make sure your Railway URL is accessible publicly (no auth on `/ws/chat` by default when pairing is disabled).

---

## 3 — Verify

1. Open your Vercel URL — you should see the ClawBot chat interface.
2. Type a message and hit **Enter** — the assistant responds via Groq.
3. Send a message to your Telegram bot — it should reply with the same AI backend.

---

## Local Development

```bash
# Start backend locally (requires Docker)
docker run -it --rm \
  -e GROQ_API_KEY=gsk_... \
  -e PROVIDER=groq \
  -e TELEGRAM_BOT_TOKEN=... \
  -e TELEGRAM_ALLOWED_USERS=your_username \
  -e ZEROCLAW_ALLOW_PUBLIC_BIND=true \
  -p 42617:42617 \
  ghcr.io/zeroclaw-labs/zeroclaw:debian \
  zeroclaw gateway

# Start web UI dev server
cd web
npm install
NEXT_PUBLIC_ZEROCLAW_URL=http://localhost:42617 npm run dev
```

---

## Repository Structure

```
ClawBot/
├── railway/
│   ├── Dockerfile        # Custom image with entrypoint
│   └── entrypoint.sh     # Generates config.toml from env vars at startup
├── web/                  # Next.js chat UI (deploy to Vercel)
│   ├── app/
│   │   ├── page.tsx      # WebSocket chat interface
│   │   ├── page.module.css
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── package.json
│   ├── next.config.js
│   └── tsconfig.json
├── railway.json          # Railway deployment config
├── vercel.json           # Vercel deployment config
└── README.md
```
