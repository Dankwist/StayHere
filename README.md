# StayHere

Сайт для бронирования гостиничных номеров. В каталоге можно отфильтровать номера по категории, цене и вместимости, посмотреть комнату в 3D и выбрать даты. После тестовой оплаты через Halyk ePay в кабинете доступны QR, PDF с подтверждением и колесо бонусов. Администратор управляет номерами и фотографиями.

[Открыть StayHere на Render](https://stayhere-6fxt.onrender.com/)

**Стек:** React, Vite, SCSS, GSAP, Three.js, Node.js, Express, PostgreSQL, Prisma, JWT, Jest и Supertest.

## Локальный запуск

Нужны Node.js 24 или 26 LTS и PostgreSQL. Создайте пустую базу `stayhere` и выполните в PowerShell:

```powershell
npm ci
npm ci --prefix client
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

В `.env` укажите свою строку `DATABASE_URL` и случайный `JWT_SECRET` длиной от 32 символов. Секрет можно сгенерировать так:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
npx prisma generate
npm run db:deploy
npm run db:seed
npm run hotel
```

Сайт откроется по адресу `http://127.0.0.1:5180`. При последующих запусках достаточно `npm run hotel`. Для создания администратора задайте `ADMIN_EMAIL` и `ADMIN_PASSWORD` в `.env` перед запуском `db:seed`. Эта команда обновляет пароль и роль указанного аккаунта.

По умолчанию платежи работают в песочнице Halyk ePay, а письма сохраняются как `.eml` в `.local/mail`. [Справочник API](docs/API.md) содержит маршруты, права доступа и примеры запросов.

## Тесты

- `npm run test:unit` — модульные тесты.
- `npm run test:api` — проверки Express через Supertest. Нужна отдельная PostgreSQL с именем, оканчивающимся на `_test`. Сначала примените к ней миграции и задайте `TEST_DATABASE_URL`.
- `npm run smoke -- http://127.0.0.1:5180` — быстрые проверки запущенного сайта и API.

GitHub Actions запускает тесты и собирает клиент при отправке изменений.

## Модель данных

```mermaid
erDiagram
  USER ||--o{ BOOKING : owns
  CATEGORY ||--o{ ROOM : classifies
  ROOM ||--o{ BOOKING : receives
  ROOM ||--o| ROOM_PHOTO : illustrates
  USER {
    string id PK
    string email UK
    string name
    string role
    string passwordHash
  }
  CATEGORY {
    int id PK
    string name UK
  }
  ROOM {
    int id PK
    int categoryId FK
    string number UK
    int capacity
    int nightlyKzt
  }
  BOOKING {
    string id PK
    string userId FK
    int roomId FK
    date checkIn
    date checkOut
    int guests
    int totalKzt
    string status
    string ticket UK
    string epayInvoiceId UK
    string rewardCode
    string reviewText
  }
  ROOM_PHOTO {
    int roomId PK,FK
    bytes content
    string version
  }
```

Фотографии номеров и природы — иллюстрации с [Pexels](https://www.pexels.com/license/).
