import { Telegraf, Context, Markup } from 'telegraf';
import { message } from 'telegraf/filters';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as https from 'https';
import * as http from 'http';
import { UserSession, UploadedFile } from './types';
import { parseGpxFile } from './gpx';
import { generateMapHtml } from './mapGenerator';

// In-memory session store
const sessions = new Map<number, UserSession>();

// Directories
const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');
const MAPS_DIR = path.resolve(process.cwd(), 'public', 'maps');

// Max file size: 20 MB
const MAX_FILE_SIZE = 20 * 1024 * 1024;

/**
 * Ensures required directories exist.
 */
function ensureDirectories(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(MAPS_DIR, { recursive: true });
}

/**
 * Sanitizes a filename to remove potentially dangerous characters.
 */
function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').substring(0, 200);
}

/**
 * Gets or creates a session for the given user.
 */
function getSession(userId: number): UserSession {
  let session = sessions.get(userId);
  if (!session) {
    const sessionDir = path.join(UPLOADS_DIR, `user_${userId}_${Date.now()}`);
    fs.mkdirSync(sessionDir, { recursive: true });
    session = {
      userId,
      sessionDir,
      files: [],
      createdAt: new Date(),
    };
    sessions.set(userId, session);
  }
  return session;
}

/**
 * Clears and removes a user's session data.
 */
function clearSession(userId: number): void {
  const session = sessions.get(userId);
  if (session) {
    try {
      fs.rmSync(session.sessionDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
    sessions.delete(userId);
  }
}

/**
 * Downloads a file from a URL to a local path.
 */
function downloadFile(url: string, destPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const transport = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(destPath);

    transport.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        const redirectUrl = response.headers.location;
        if (redirectUrl) {
          file.close();
          fs.unlinkSync(destPath);
          downloadFile(redirectUrl, destPath).then(resolve).catch(reject);
          return;
        }
      }

      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      file.close();
      try { fs.unlinkSync(destPath); } catch { /* ignore */ }
      reject(err);
    });
  });
}

/**
 * Returns the inline keyboard shown after file uploads.
 */
function getSessionKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🗺 Сгенерировать карту', 'generate_map')],
    [Markup.button.callback('❌ Отменить', 'cancel_session')],
  ]);
}

/**
 * Returns the welcome inline keyboard.
 */
function getWelcomeKeyboard(baseUrl: string) {
  const appUrl = `${baseUrl}/app/index.html`;
  return Markup.inlineKeyboard([
    [Markup.button.webApp('⛵ Палуба (мини-приложение)', appUrl)],
    [Markup.button.callback('📂 Начать загрузку GPX', 'start_upload')],
  ]);
}

/**
 * Generates the map and sends the link.
 */
async function handleGenerateMap(ctx: Context, baseUrl: string): Promise<void> {
  const userId = ctx.from?.id;
  if (!userId) return;

  const session = sessions.get(userId);

  if (!session || session.files.length === 0) {
    await ctx.answerCbQuery('Сначала загрузите хотя бы один GPX файл');
    return;
  }

  await ctx.answerCbQuery();
  await ctx.editMessageText('⏳ Генерирую карту…');

  try {
    // Parse all GPX files
    const segments = [];
    for (let i = 0; i < session.files.length; i++) {
      const file = session.files[i];
      try {
        const segment = parseGpxFile(file.filePath, file.originalName.replace(/\.gpx$/i, ''), i);
        segments.push(segment);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        await ctx.reply(`⚠️ Ошибка в файле «${file.originalName}»: ${errorMessage}. Пропускаю.`);
      }
    }

    if (segments.length === 0) {
      await ctx.reply(
        '❌ Не удалось найти данные треков в загруженных файлах.\nПопробуйте другие GPX файлы.',
        getWelcomeKeyboard(baseUrl)
      );
      clearSession(userId);
      return;
    }

    // Generate map HTML
    const mapHtml = generateMapHtml(segments);
    const mapId = crypto.randomUUID();
    const mapDir = path.join(MAPS_DIR, mapId);
    fs.mkdirSync(mapDir, { recursive: true });
    fs.writeFileSync(path.join(mapDir, 'index.html'), mapHtml, 'utf-8');

    const mapUrl = `${baseUrl}/maps/${mapId}/index.html`;

    // Summary of segments
    const summary = segments.map((s, i) => {
      const speed = s.avgSpeedKnots !== null ? `${s.avgSpeedKnots.toFixed(1)} kt` : 'N/A';
      return `  ${i + 1}. ${s.name} — ${s.distanceNm.toFixed(1)} NM, ${speed}`;
    }).join('\n');

    await ctx.reply(
      `✅ Карта готова!\n\n` +
      `📊 Сегменты:\n${summary}\n\n` +
      `🗺 ${mapUrl}`,
      Markup.inlineKeyboard([
        [Markup.button.url('🌐 Открыть карту', mapUrl)],
        [Markup.button.callback('📂 Новая карта', 'start_upload')],
      ])
    );

    clearSession(userId);

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    console.error('[bot] Error generating map:', errorMessage);
    await ctx.reply(
      '❌ Произошла ошибка при генерации карты. Попробуйте снова.',
      getWelcomeKeyboard(baseUrl)
    );
  }
}

/**
 * Creates and configures the Telegraf bot.
 */
export function createBot(token: string, baseUrl: string): Telegraf {
  ensureDirectories();

  const bot = new Telegraf(token);

  // /start command
  bot.start((ctx) => {
    clearSession(ctx.from.id);
    ctx.reply(
      '👋 Привет!\n\n' +
      'Я создаю интерактивные карты из GPX-треков.\n\n' +
      '📎 Загрузите один или несколько GPX файлов, и я покажу маршруты на карте с расстоянием и скоростью.\n\n' +
      '⛵ Кнопка «Палуба» открывает маленькое мини-приложение с подсказками.',
      getWelcomeKeyboard(baseUrl)
    );
  });

  bot.command('app', (ctx) => {
    const appUrl = `${baseUrl}/app/index.html`;
    ctx.reply(
      '⛵ Открой палубу — там короткая памятка по шагам.',
      Markup.inlineKeyboard([[Markup.button.webApp('⛵ Палуба', appUrl)]])
    );
  });

  // Inline button: start upload
  bot.action('start_upload', async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;

    clearSession(userId);
    getSession(userId); // Create fresh session

    await ctx.answerCbQuery();
    await ctx.editMessageText(
      '📂 Сессия начата!\n\n' +
      'Отправьте GPX файлы как документы.\n' +
      'Когда закончите — нажмите «Сгенерировать карту».'
    );
  });

  // Inline button: generate map
  bot.action('generate_map', async (ctx) => {
    await handleGenerateMap(ctx, baseUrl);
  });

  // Inline button: cancel
  bot.action('cancel_session', async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;

    clearSession(userId);
    await ctx.answerCbQuery('Сессия отменена');
    await ctx.editMessageText(
      '🗑 Сессия отменена. Все файлы удалены.',
    );
    await ctx.reply(
      'Чтобы начать заново:',
      getWelcomeKeyboard(baseUrl)
    );
  });

  // /cancel command (keep as fallback)
  bot.command('cancel', (ctx) => {
    clearSession(ctx.from.id);
    ctx.reply(
      '🗑 Сессия отменена.',
      getWelcomeKeyboard(baseUrl)
    );
  });

  // /done command (keep as fallback)
  bot.command('done', async (ctx) => {
    const session = sessions.get(ctx.from.id);
    if (!session || session.files.length === 0) {
      ctx.reply('Сначала загрузите хотя бы один GPX файл.', getWelcomeKeyboard(baseUrl));
      return;
    }

    // Trigger map generation
    await ctx.reply('⏳ Генерирую карту…');

    try {
      const segments = [];
      for (let i = 0; i < session.files.length; i++) {
        const file = session.files[i];
        try {
          const segment = parseGpxFile(file.filePath, file.originalName.replace(/\.gpx$/i, ''), i);
          segments.push(segment);
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          await ctx.reply(`⚠️ Ошибка в файле «${file.originalName}»: ${errorMessage}. Пропускаю.`);
        }
      }

      if (segments.length === 0) {
        await ctx.reply('❌ Не удалось найти данные треков.', getWelcomeKeyboard(baseUrl));
        clearSession(ctx.from.id);
        return;
      }

      const mapHtml = generateMapHtml(segments);
      const mapId = crypto.randomUUID();
      const mapDir = path.join(MAPS_DIR, mapId);
      fs.mkdirSync(mapDir, { recursive: true });
      fs.writeFileSync(path.join(mapDir, 'index.html'), mapHtml, 'utf-8');

      const mapUrl = `${baseUrl}/maps/${mapId}/index.html`;

      const summary = segments.map((s, i) => {
        const speed = s.avgSpeedKnots !== null ? `${s.avgSpeedKnots.toFixed(1)} kt` : 'N/A';
        return `  ${i + 1}. ${s.name} — ${s.distanceNm.toFixed(1)} NM, ${speed}`;
      }).join('\n');

      await ctx.reply(
        `✅ Карта готова!\n\n📊 Сегменты:\n${summary}\n\n🗺 ${mapUrl}`,
        Markup.inlineKeyboard([
          [Markup.button.url('🌐 Открыть карту', mapUrl)],
          [Markup.button.callback('📂 Новая карта', 'start_upload')],
        ])
      );

      clearSession(ctx.from.id);

    } catch (err) {
      console.error('[bot] Error generating map:', err);
      await ctx.reply('❌ Ошибка при генерации карты.', getWelcomeKeyboard(baseUrl));
    }
  });

  // Handle document uploads
  bot.on(message('document'), async (ctx) => {
    const doc = ctx.message.document;

    if (!doc.file_name) {
      ctx.reply('Не удалось прочитать имя файла. Попробуйте ещё раз.');
      return;
    }

    // Check extension
    if (!doc.file_name.toLowerCase().endsWith('.gpx')) {
      ctx.reply('⚠️ Принимаю только GPX файлы. Отправьте файл с расширением .gpx');
      return;
    }

    // Check file size
    if (doc.file_size && doc.file_size > MAX_FILE_SIZE) {
      ctx.reply('⚠️ Файл слишком большой. Максимум 20 МБ.');
      return;
    }

    try {
      const fileLink = await ctx.telegram.getFileLink(doc.file_id);
      const session = getSession(ctx.from.id);

      const sanitizedName = sanitizeFilename(doc.file_name);
      const destFilename = `${Date.now()}_${sanitizedName}`;
      const destPath = path.join(session.sessionDir, destFilename);

      await downloadFile(fileLink.href, destPath);

      const uploadedFile: UploadedFile = {
        originalName: doc.file_name,
        filePath: destPath,
      };
      session.files.push(uploadedFile);

      const fileList = session.files.map((f, i) => `  ${i + 1}. ${f.originalName}`).join('\n');

      ctx.reply(
        `✅ Файл принят: «${doc.file_name}»\n\n` +
        `📋 Загружено файлов: ${session.files.length}\n${fileList}\n\n` +
        `Загрузите ещё файлы или нажмите кнопку:`,
        getSessionKeyboard()
      );

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('[bot] Error downloading file:', errorMessage);
      ctx.reply('❌ Не удалось скачать файл. Попробуйте ещё раз.');
    }
  });

  // Handle non-document messages
  bot.on('message', (ctx) => {
    if ('text' in ctx.message && !ctx.message.text.startsWith('/')) {
      ctx.reply(
        'Отправьте GPX файлы или используйте кнопки ниже:',
        getWelcomeKeyboard(baseUrl)
      );
    }
  });

  return bot;
}
