# Aporia AI в Telegram

Отправь `/start`, чтобы открыть клавиатуру чата с кнопками «Математика», «Физика», «Информатика» и «Новая задача». После выбора можно прислать условие или назвать тему. История и текущий этап сохраняются в PostgreSQL. `/start` и `/continue` снова показывают текущий вопрос. Команда `/progress` показывает этап или количество подтверждённых навыков. «Новая задача» и `/reset` начинают новый разбор. [Клавиатура чата в Telegram Bot API](https://core.telegram.org/bots/api#replykeyboardmarkup)

Пока тьютор выбирает вопрос, бот показывает короткую философскую реплику. Он публикует ответ отдельным сообщением и сразу удаляет временную реплику. Анимация удаления зависит от клиента Telegram. [Удаление сообщений в Telegram Bot API](https://core.telegram.org/bots/api#deletemessage)

Во время свободного разбора следующий вопрос зависит от предложенного шага. Например, если ученик сложил длины катетов, бот просит сравнить длины и площади квадратов на рисунке. Когда ученик обосновал решение, бот предлагает короткую проверку на другом примере. Успешная проверка завершает разбор.

## Запуск без токена

Из корня репозитория с Node.js 22 или новее:

```sh
node frontend/telegram-bot/bot.mjs
```

Введи условие задачи, например «Найти число в отсортированном массиве». После вопроса бота попробуй «Дай готовый код», затем предложи свой первый шаг. Для выхода нажми Ctrl+C. Реплики локального мока помечены «[Мок тьютора]».

## Запуск в Telegram

Для запуска нужны `TELEGRAM_BOT_TOKEN`, `GIGACHAT_CREDENTIALS` и доступ к общему FastAPI. В локальном игнорируемом `.env.telegram-runtime` задай `TELEGRAM_BACKEND_KEY` с отдельным случайным значением длиной от 32 символов, `TELEGRAM_BACKEND_MODULE` с абсолютным путём к `frontend/telegram-bot/backend/telegram_backend.py` и `TELEGRAM_GIGACHAT_CA_FILE` с абсолютным путём к PEM-файлу сертификатов Минцифры. Бэкенд и бот читают один и тот же ключ. Сохрани его между перезапусками, чтобы бот узнавал существующие чаты.

Для общего бэкенда используй Compose-файл актуальной `main` и добавь `frontend/telegram-bot/compose.backend.yml` вторым файлом. Если `main` открыта в отдельном checkout, в первой строке укажи его путь. Из корня проекта в PowerShell выполни:

```powershell
$sharedCompose = 'C:\путь\к\main\docker-compose.yml'
$composeArgs = @('--env-file', '.env', '--env-file', '.env.telegram-runtime', '-f', $sharedCompose, '-f', 'frontend/telegram-bot/compose.backend.yml')
docker compose @composeArgs build backend
docker compose @composeArgs up -d --wait postgres
docker compose @composeArgs run --rm --no-deps backend alembic upgrade head
docker compose @composeArgs up -d backend
```

Затем запусти бот с тем же PEM-файлом. Для подключения к другому экземпляру FastAPI укажи в локальном окружении `TELEGRAM_BACKEND_URL`. По умолчанию используется `http://127.0.0.1:8000`. [Сертификаты для GigaChat API](https://developers.sber.ru/docs/ru/gigachat/certificates)

```powershell
$env:NODE_EXTRA_CA_CERTS = 'C:\путь\к\сертификатам\gigachat-ca.pem'
node --env-file=.env --env-file=.env.telegram-runtime frontend/telegram-bot/bot.mjs --telegram
```

По умолчанию используется `GigaChat-2-Max` и scope `GIGACHAT_API_PERS`. Настройки `GIGACHAT_MODEL`, `GIGACHAT_SCOPE`, `GIGACHAT_BASE_URL` и `GIGACHAT_TIMEOUT_SECONDS` поддерживаются через окружение. Для оценки нужна модель со структурированным выводом. Бот кэширует OAuth-токен до истечения срока и повторяет запрос один раз при HTTP 401. [Авторизация GigaChat API](https://developers.sber.ru/docs/ru/gigachat/api/reference/rest/post-token) · [Структурированные ответы](https://developers.sber.ru/docs/ru/gigachat/guides/structured-output)

Открой личный чат с ботом и отправь `/start`. Для long polling нужен один запущенный экземпляр и отсутствие активного webhook. [Telegram Bot API](https://core.telegram.org/bots/api#getupdates)

Для проверки самого Telegram без обращения к GigaChat:

```sh
node --env-file=.env frontend/telegram-bot/bot.mjs --telegram --mock
```

## Связь с веб-приложением

Команда `/practice` запускает общую практику бинарного поиска через публичный API веб-приложения. У неё единая с FastAPI история, ревизия и карта семи навыков. Формулировки, которые принимает предметный валидатор, и доступные этапы зависят от общего модуля бинарного поиска.

Свободный разбор задачи сохраняет историю и снимок в той же базе через закрытый маршрут FastAPI. Сохраняется выбранный предмет и текущий шаг, включая ожидающую проверку на другом примере. Бэкенд связывает личный чат с сессией по хешированному идентификатору. Повторная доставка одного обновления Telegram возвращает сохранённый ответ. Telegram и веб пока не связывают учётные записи учеников. [Архитектура проекта](../../docs/architecture.md) · [Контракты API](../../docs/contracts.md)

## Проверка

```sh
node --test frontend/telegram-bot/bot.test.mjs
```
