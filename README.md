# GPX Map Bot

**English:** Telegram bot that accepts GPX track files, parses them server-side, and serves interactive Leaflet maps (OpenStreetMap) with distance in nautical miles (NM) and average speed in knots. Includes a small Telegram Mini App (“Deck”) with quick instructions.

**Русский:** Telegram-бот принимает GPX-треки, считает дистанцию в морских милях и среднюю скорость в узлах, выдаёт ссылку на интерактивную карту. Есть мини-приложение «Палуба» с подсказками и морским оформлением.

Репозиторий: [github.com/zobnin8-ux/gpx-map-bot](https://github.com/zobnin8-ux/gpx-map-bot)

---

## Возможности

- Загрузка **одного или нескольких** файлов `.gpx` в чат (как **документы**).
- Генерация **HTML-карты** (Leaflet + OSM): каждый файл — отдельный цветной сегмент, легенда, попапы по клику.
- Метрики: **дистанция в NM**, **средняя скорость в kt** (если в GPX есть временные метки у точек).
- Адаптивная вёрстка карты под мобильные экраны.
- **Telegram Mini App** по адресу `{BASE_URL}/app/index.html` — кнопка «Палуба» и команда `/app`.
- Отдача карт и статики через **Express** (`public/`).

## Стек

- Node.js **18+**, TypeScript (**strict**), сборка `tsc` → `dist/`.
- **Telegraf** (long polling), **Express**, **fast-xml-parser** (GPX), **dotenv**.

## Требования

- Node.js **18+**
- Токен бота от [@BotFather](https://t.me/BotFather)
- Для продакшена — **публичный HTTPS URL** (карты и Mini App открываются по ссылке из Telegram)

## Быстрый старт

### 1. Клонирование и зависимости

```bash
git clone https://github.com/zobnin8-ux/gpx-map-bot.git
cd gpx-map-bot
npm install
```

### 2. Переменные окружения

```bash
cp .env.example .env
```

Заполните `.env`:

| Переменная   | Назначение |
|--------------|------------|
| `BOT_TOKEN`  | Токен от BotFather (**никогда** не коммитьте в git). |
| `BASE_URL`   | Публичный базовый URL сервера **без** завершающего `/`. Для локальных тестов HTTP: `http://localhost:3000`. В проде — `https://ваш-домен`. |
| `PORT`       | Порт HTTP (по умолчанию `3000`). |

Пример:

```env
BOT_TOKEN=123456789:AA...your_token...
BASE_URL=http://localhost:3000
PORT=3000
```

### 3. Запуск в режиме разработки

```bash
npm run dev
```

В логах ожидаются строки вида: сервер слушает порт и `[bot] Telegram bot is running`.

### 4. Продакшен-сборка

```bash
npm run build
npm start
```

Скрипты из `package.json`: `dev`, `build`, `start`, `clean`.

## Как пользоваться ботом

1. Откройте бота в Telegram, отправьте **`/start`**.
2. При желании откройте **«Палуба (мини-приложение)»** или команду **`/app`** — краткая памятка.
3. Нажмите **«Начать загрузку GPX»** (или просто отправляйте файлы после `/start`, если сессия уже есть).
4. Отправьте один или несколько файлов **`.gpx` именно как документы** (не как сжатые «фото файла», если клиент искажает расширение).
5. Нажмите **«Сгенерировать карту»** или отправьте **`/done`**.
6. Перейдите по ссылке **«Открыть карту»** — откроется сгенерированная страница на вашем `BASE_URL`.

### Команды

| Команда    | Описание |
|------------|----------|
| `/start`   | Приветствие, сброс сессии, клавиатура с Палубой и загрузкой |
| `/app`     | Кнопка открытия Mini App «Палуба» |
| `/done`    | Сгенерировать карту из загруженных GPX |
| `/cancel`  | Отменить сессию и удалить временные файлы |

Лимиты: размер одного файла до **20 МБ** (см. `src/bot.ts`).

## Telegram Mini App («Палуба»)

- Статическая страница: **`public/app/index.html`**, URL: **`{BASE_URL}/app/index.html`**.
- Telegram для Mini App в реальных условиях ожидает **HTTPS** и корректный публичный домен; локально без туннеля Mini App может не открываться из клиента.
- В [@BotFather](https://t.me/BotFather) можно назначить **Menu Button** → Web App на тот же URL, чтобы кнопка была всегда под полем ввода.

## Docker

### Docker Compose

```bash
cp .env.example .env
# отредактируйте .env
docker-compose up -d --build
```

Тома: карты в `public/maps`, временные загрузки в `data/uploads`.

### Образ вручную

```bash
docker build -t gpx-map-bot .
docker run -d --name gpx-map-bot -p 3000:3000 --env-file .env gpx-map-bot
```

## Деплой (Render / Railway / VPS)

Общая схема:

1. Подключите репозиторий к платформе.
2. Команды сборки: `npm install && npm run build`, старт: `npm start` (как в `render.yaml`).
3. Задайте переменные: **`BOT_TOKEN`**, **`BASE_URL`** (HTTPS-URL вашего сервиса), **`PORT`** (часто платформа подставляет свой — при необходимости синхронизируйте с прокси).

На VPS: reverse proxy (nginx/Caddy) на порт приложения, TLS (Let's Encrypt).

## Дополнительно: тест карты без бота

В корне есть **`test-map.ts`**: читает `1.gpx` … `6.gpx` из корня репозитория и пишет **`public/maps/test/index.html`**. Удобно проверить генерацию карты при уже запущенном сервере:

```bash
npx tsx test-map.ts
# затем в браузере: http://localhost:3000/maps/test/index.html
```

## Структура проекта

```
├── src/
│   ├── index.ts          # Точка входа: env, сервер, запуск бота
│   ├── bot.ts            # Telegraf: сессии, загрузки, генерация ссылок
│   ├── server.ts         # Express: статика из public/, /health
│   ├── gpx.ts            # Парсинг GPX, NM / kt
│   ├── mapGenerator.ts   # HTML + Leaflet для карты
│   └── types.ts          # Типы
├── public/
│   ├── app/
│   │   └── index.html    # Telegram Mini App «Палуба»
│   └── maps/             # Сгенерированные карты (в git не входит)
├── data/uploads/         # Временные файлы сессий (в git не входит)
├── test-map.ts           # Локальная проверка генерации карты
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── render.yaml
├── package.json
├── tsconfig.json
└── README.md
```

## Health check

- **`GET /health`** — ответ `OK` (если запрос доходит до Express-маршрута).

## Устранение неполадок

| Симптом | Что проверить |
|---------|----------------|
| `409 Conflict` / `terminated by other getUpdates request` | На один токен допускается **один** процесс long polling. Остановите второй инстанс (другой терминал, Docker, облако). |
| Карта или Mini App не открываются | **`BASE_URL`** должен совпадать с реальным адресом сайта; в проде нужен **HTTPS**. |
| Бот не принимает файл | Отправляйте **документ** с расширением `.gpx`. |
| Пустой трек | В GPX должны быть точки трека (`trk` / `trkpt`). |

## Лицензия

MIT
