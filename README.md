# GPX Map Bot

Telegram bot that accepts GPX files and generates interactive web maps with route visualization, distance (NM), and speed (knots) metrics.

## Features

- Upload one or multiple GPX files via Telegram
- Generates a shareable interactive map using Leaflet + OpenStreetMap
- Each GPX file displayed as a separate colored track segment
- Distance calculated in nautical miles (NM)
- Average speed calculated in knots (kt)
- Clean legend and click popups with segment metrics
- Mobile responsive fullscreen map

## Prerequisites

- Node.js 18+
- A Telegram bot token from [@BotFather](https://t.me/BotFather)
- A publicly accessible URL for serving maps (for production)

## Quick Start

### 1. Clone and install

```bash
git clone <your-repo>
cd gpx-map-bot
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
BOT_TOKEN=your_telegram_bot_token_here
BASE_URL=http://localhost:3000
PORT=3000
```

### 3. Run in development mode

```bash
npm run dev
```

### 4. Build and run for production

```bash
npm run build
npm start
```

## Docker Deployment

### Build and run with Docker Compose

```bash
cp .env.example .env
# Edit .env with your values
docker-compose up -d --build
```

### Build and run with Docker

```bash
docker build -t gpx-map-bot .
docker run -d \
  --name gpx-map-bot \
  -p 3000:3000 \
  --env-file .env \
  gpx-map-bot
```

## Deployment

### Railway / Render

1. Push to a Git repository
2. Connect to Railway or Render
3. Set environment variables:
   - `BOT_TOKEN` — your Telegram bot token
   - `BASE_URL` — your public URL (e.g. `https://your-app.railway.app`)
   - `PORT` — `3000` (or as required by platform)
4. Deploy

### VPS

1. Clone the repo on your server
2. Install Node.js 18+
3. Run `npm install && npm run build && npm start`
4. Set up a reverse proxy (nginx) pointing to port 3000
5. Configure SSL with Let's Encrypt

## Usage

1. Open your bot in Telegram
2. Send `/start`
3. Upload one or more `.gpx` files
4. Send `/done`
5. Receive a link to your interactive map

## Commands

| Command   | Description                           |
|-----------|---------------------------------------|
| `/start`  | Start a new session                   |
| `/done`   | Generate map from uploaded GPX files  |
| `/cancel` | Cancel session and clear uploads      |

## Project Structure

```
├── src/
│   ├── index.ts          # Entry point
│   ├── bot.ts            # Telegram bot logic
│   ├── server.ts         # Express HTTP server
│   ├── gpx.ts            # GPX parsing and metrics
│   ├── mapGenerator.ts   # HTML map generation
│   └── types.ts          # TypeScript type definitions
├── public/
│   └── maps/             # Generated map files
├── data/
│   └── uploads/          # Temporary upload sessions
├── .env.example
├── package.json
├── tsconfig.json
├── Dockerfile
├── docker-compose.yml
└── README.md
```

## Environment Variables

| Variable    | Description                                      | Example                          |
|-------------|--------------------------------------------------|----------------------------------|
| `BOT_TOKEN` | Telegram bot token from BotFather                | `123456:ABC-DEF...`              |
| `BASE_URL`  | Public base URL where the server is accessible   | `https://your-domain.com`        |
| `PORT`      | Server port                                      | `3000`                           |

## License

MIT
