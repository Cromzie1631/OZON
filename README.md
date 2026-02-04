# BookOzonCabinet

Telegram-бот — личный кабинет для сотрудников склада по обработке книг для импорта в Ozon (шаблон XLSX «Печатная книга»).

## Технологии

- **Node.js 20+**, TypeScript
- **grammY** + @grammY/conversations (wizard)
- **Google Sheets API** — главная БД
- **S3/MinIO** — хранение фото
- **BullMQ + Redis** — очередь задач
- **exceljs** — экспорт XLSX
- **zod** — валидация
- **pino** — логирование

## Быстрый старт

### 1. Клонирование и установка

```bash
npm install
```

### 2. Переменные окружения

Скопируйте `.env.example` в `.env` и заполните:

```bash
cp .env.example .env
```

Обязательные:
- `TELEGRAM_BOT_TOKEN` — токен от @BotFather
- `GOOGLE_SHEET_ID` — ID таблицы (из URL)
- `GOOGLE_SERVICE_ACCOUNT_JSON` — JSON ключа сервисного аккаунта (строка, base64 или путь к файлу)

Опционально (бот работает без них в режиме заглушки):
- `AI_API_KEY`, `AI_MODEL_VISION`, `AI_MODEL_TEXT` — OpenAI-совместимый API
- `SEARCH_API_KEY`, `SEARCH_CX` — Google Custom Search Engine

### 3. Google Service Account

1. [Google Cloud Console](https://console.cloud.google.com/) → APIs & Services → Credentials
2. Create Service Account → скачать JSON-ключ
3. В таблицу: Права доступа → Добавить email сервисного аккаунта с правом «Редактор»
4. В `.env`:
   - `GOOGLE_SERVICE_ACCOUNT_JSON=./credentials.json` (путь)
   - или `GOOGLE_SERVICE_ACCOUNT_JSON=base64:...` (base64 строки JSON)

### 4. Запуск через Docker Compose

```bash
docker-compose up -d
```

Сервисы:
- `api` — бот (порт 3000 не используется, бот — polling)
- `worker` — обработка фото/поиска
- `redis`
- `minio` (порты 9000, 9001)

### 5. Инициализация таблицы

Отправьте боту команду `/init_sheets` (требуется роль ADMIN). Создаются листы:
- `items` — каталог книг
- `audit` — журнал действий
- `exports` — история экспортов
- `dicts` — справочники
- `settings` — настройки (упаковка, НДС и т.п.)

### 6. S3/MinIO

Локально MinIO доступен на `http://localhost:9000`. Для публичных URL фотографий:
- Настройте `S3_PUBLIC_BASE_URL` (например `http://localhost:9000/bookozon`)
- В MinIO: Bucket → Access Policy → `public` (или нужная политика для чтения)

## Команды бота

| Команда | Описание |
|---------|----------|
| `/start` | Главное меню |
| `/init_sheets` | Создать листы в таблице (ADMIN) |

## Меню

- **➕ Добавить книгу** — wizard: фото → ИИ/поиск → подтверждение → место → цена/НДС → сохранение
- **🔎 Поиск** — по ISBN, SKU, названию, автору, месту
- **📦 Изменить место** — быстрый ввод нового стеллажа/ячейки/коробки
- **📤 Экспорт Ozon** — MANAGER/ADMIN: выгрузка XLSX
- **📊 Отчёты** — MANAGER/ADMIN: статистика, проблемные книги, топ сотрудников
- **⚙️ Админка** — ADMIN: настройки, init

## Роли

- **ADMIN** — `ADMIN_IDS` в `.env` (user_id через запятую)
- **MANAGER** — `MANAGER_IDS`
- **STAFF** — остальные (добавление, поиск, изменение места)

## Структура Google Sheet

### items

| id | sku | status | isbn | title | authors | publisher | ... | shelf | cell | box | price | vat | photoMainUrl | ... |
|----|-----|--------|------|-------|---------|-----------|-----|-------|------|-----|-------|-----|--------------|-----|

### audit

| timestamp | userId | action | details | itemId |

### exports

| timestamp | userId | count | fileUrl |

### dicts

| key | fromValue | toValue |

Для маппинга направлений/жанров под Ozon.

### settings

| key | value |
|----|-------|
| package_S_weight | 200 |
| package_S_width | 150 |
| ... | ... |
| default_vat | 10 |

## Запуск без Docker

```bash
# Терминал 1: Redis
redis-server

# Терминал 2: MinIO (или другой S3)
minio server /data

# Терминал 3: Бот
npm run dev

# Терминал 4: Воркер
npm run worker:dev
```

## Скрипты

```bash
npm run build       # Сборка
npm start           # Запуск бота
npm run worker      # Запуск воркера
npm run init-sheets # CLI инициализация таблицы (без бота)
```

## Обработка ошибок

- Очередь BullMQ: 3 попытки, exponential backoff
- AI/Search: при отсутствии ключей — режим заглушки (без падений)
- Логи — pino (JSON в production, pretty в development)
