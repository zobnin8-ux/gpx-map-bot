import 'dotenv/config';
import { createBot } from './bot';
import { startServer } from './server';

// Validate required environment variables
const BOT_TOKEN = process.env.BOT_TOKEN;
const BASE_URL = process.env.BASE_URL;
const PORT = parseInt(process.env.PORT || '3000', 10);

if (!BOT_TOKEN) {
  console.error('[fatal] BOT_TOKEN environment variable is not set.');
  process.exit(1);
}

if (!BASE_URL) {
  console.error('[fatal] BASE_URL environment variable is not set.');
  process.exit(1);
}

// Remove trailing slash from BASE_URL
const baseUrl = BASE_URL.replace(/\/+$/, '');

// Start Express server
startServer(PORT);

// Start Telegram bot
const bot = createBot(BOT_TOKEN, baseUrl);

bot.launch()
  .then(() => {
    console.log('[bot] Telegram bot is running');
  })
  .catch((err) => {
    console.error('[fatal] Failed to start bot:', err);
    process.exit(1);
  });

// Graceful shutdown
process.once('SIGINT', () => {
  console.log('[shutdown] SIGINT received');
  bot.stop('SIGINT');
  process.exit(0);
});

process.once('SIGTERM', () => {
  console.log('[shutdown] SIGTERM received');
  bot.stop('SIGTERM');
  process.exit(0);
});
