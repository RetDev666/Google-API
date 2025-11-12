# Налаштування Google Maps API

Цей документ описує кроки для налаштування Google Maps API в проекті Transport Monitoring System.

## Крок 1: Отримання API ключа

### 1.1. Створення проекту в Google Cloud

1. Перейдіть на [Google Cloud Console](https://console.cloud.google.com/)
2. Увійдіть у свій Google акаунт
3. Натисніть "Select a project" → "New Project"
4. Введіть назву проекту (наприклад: "Transport Monitoring")
5. Натисніть "Create"

### 1.2. Увімкнення Maps JavaScript API

1. У лівому меню оберіть "APIs & Services" → "Library"
2. У пошуку введіть "Maps JavaScript API"
3. Оберіть "Maps JavaScript API" зі списку
4. Натисніть кнопку "Enable"
5. Дочекайтеся активації API (зазвичай кілька секунд)

### 1.3. Створення API ключа

1. Перейдіть в "APIs & Services" → "Credentials"
2. Натисніть "Create Credentials" → "API Key"
3. Скопіюйте створений API ключ (він буде виглядати як `AIza...`)
4. **Важливо:** Збережіть ключ в безпечному місці!

### 1.4. (Рекомендовано) Обмеження API ключа

Для безпеки обмежте використання API ключа:

1. Натисніть на створений API ключ для редагування
2. В розділі **"API restrictions"**:
   - Оберіть "Restrict key"
   - Виберіть "Maps JavaScript API" зі списку
3. В розділі **"Application restrictions"**:
   - Оберіть "HTTP referrers (web sites)"
   - Додайте ваші домени:
     ```
     http://localhost:3000/*
     http://127.0.0.1:3000/*
     https://yourdomain.com/*
     ```
4. Натисніть "Save"

**Примітка:** Для тестування можна залишити обмеження без змін, але для production обов'язково додайте обмеження!

## Крок 2: Налаштування в проекті

### Варіант A: Локальна розробка (без Docker)

#### Windows PowerShell:

1. Створіть файл `frontend/.env`:
   ```env
   VITE_GMAPS_API_KEY=ваш_api_ключ_тут
   ```

2. Або встановіть змінну середовища:
   ```powershell
   $env:VITE_GMAPS_API_KEY = "ваш_api_ключ_тут"
   ```

3. Перезапустіть сервер розробки frontend:
   ```powershell
   npm run dev
   ```

#### Windows CMD:

```cmd
set VITE_GMAPS_API_KEY=ваш_api_ключ_тут
```

#### Linux/Mac:

```bash
export VITE_GMAPS_API_KEY="ваш_api_ключ_тут"
```

Або створіть файл `frontend/.env`:
```env
VITE_GMAPS_API_KEY=ваш_api_ключ_тут
```

### Варіант B: З Docker

1. Створіть файл `frontend/.env`:
   ```env
   VITE_GMAPS_API_KEY=ваш_api_ключ_тут
   ```

2. Або встановіть змінну середовища перед запуском:
   ```bash
   # Windows PowerShell
   setx VITE_GMAPS_API_KEY "ваш_api_ключ_тут"
   
   # Linux/Mac
   export VITE_GMAPS_API_KEY="ваш_api_ключ_тут"
   ```

3. Перезапустіть Docker контейнери:
   ```bash
   docker compose -f infra/docker-compose.yml down
   docker compose -f infra/docker-compose.yml up -d --build
   ```

**Примітка:** Після зміни змінної через `setx` потрібно перезапустити PowerShell.

## Крок 3: Перевірка

1. Запустіть frontend: `http://localhost:3000`
2. Відкрийте вкладку "Карта"
3. Якщо все налаштовано правильно, ви побачите карту Google Maps
4. Якщо виникає помилка, перевірте:
   - Чи правильно вставлений API ключ
   - Чи увімкнено Maps JavaScript API
   - Чи додано ваш домен до HTTP referrers (якщо використовували обмеження)
   - Чи перезапущено сервер після додавання API ключа

## Типові помилки

### "API ключ Google Maps не налаштовано"
- Перевірте, чи створено файл `frontend/.env` з правильним ключем
- Перевірте, чи перезапущено сервер після додавання ключа
- Перевірте, чи правильно названа змінна: `VITE_GMAPS_API_KEY` (має починатися з `VITE_`)

### "Невірний API ключ Google Maps"
- Перевірте, чи правильно скопійовано API ключ
- Перевірте, чи не містить ключ зайвих пробілів
- Перевірте, чи не вичерпано квоту API в Google Cloud Console

### "Домен не дозволено для цього API ключа"
- Перевірте налаштування HTTP referrers в Google Cloud Console
- Переконайтеся, що додано `http://localhost:3000/*` та `http://127.0.0.1:3000/*`

## Квоти та ціни

Google Maps JavaScript API має безкоштовну квоту:
- **$200 безкоштовного кредиту на місяць**
- Це приблизно 28,000 завантажень карти на місяць
- Після вичерпання квоти стягується плата

Детальніше про ціни: https://mapsplatform.google.com/pricing/

## Безпека

⚠️ **Важливо:**
- Ніколи не комітьте файл `.env` з API ключем в Git
- Додайте `frontend/.env` в `.gitignore`
- Використовуйте обмеження API ключа в production
- Регулярно перевіряйте використання API ключа в Google Cloud Console

## Додаткова інформація

- [Документація Google Maps JavaScript API](https://developers.google.com/maps/documentation/javascript)
- [Google Cloud Console](https://console.cloud.google.com/)
- [Керування API ключами](https://console.cloud.google.com/apis/credentials)

