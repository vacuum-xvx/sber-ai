# ИФИ в Telegram

[Приветственная карточка ИФИ](assets/ifi-welcome.png)

Отправь `/start`, чтобы открыть клавиатуру с кнопками «Математика», «Физика», «Информатика» и «Новая задача». Она появляется и при повторном `/start`, сохраняя текущий разбор. После выбора предмета под полем ввода остаётся одна кнопка «↩ Назад». Пришли условие или назови тему. После завершения разбора снова видны кнопки предметов. [Клавиатура чата в Telegram Bot API](https://core.telegram.org/bots/api#replykeyboardmarkup)

Кнопка «↩ Назад» и команды `/back` и `/topics` открывают предметы и сохраняют текущую задачу. `/continue` восстанавливает её последний вопрос, `/reset` начинает новую задачу, а `/progress` показывает этап или количество подтверждённых навыков. История и прогресс сохраняются в PostgreSQL. [Меню команд Telegram](https://core.telegram.org/bots/features#menu-button)

Если тьютору нужно больше 250 мс, бот показывает короткую философскую реплику. После сохранения хода в общей истории он публикует следующий вопрос и удаляет из чата фразу ожидания и полученный ответ ученика. Условие задачи остаётся в чате. Сообщение от кнопки отправляется на удаление сразу после получения. Бот продолжает принимать новые обновления, пока GigaChat готовит ответ. Анимация удаления зависит от клиента Telegram. [Удаление сообщений в Telegram Bot API](https://core.telegram.org/bots/api#deletemessage)

Во время свободного разбора следующий вопрос зависит от предложенного шага. Например, если ученик сложил длины катетов, бот просит сравнить длины и площади квадратов на рисунке. Когда ученик обосновал решение, бот предлагает короткую проверку на другом примере. Успешная проверка завершает разбор.

## Запуск без токена

Из корня репозитория с Node.js 22 или новее:

```sh
node frontend/telegram-bot/bot.mjs
```

Введи условие задачи, например «Найти число в отсортированном массиве». После вопроса бота попробуй «Дай готовый код», затем предложи свой первый шаг. Для выхода нажми Ctrl+C. Реплики локального мока помечены «[Мок тьютора]».

## Запуск в Telegram

Для запуска нужны `TELEGRAM_BOT_TOKEN`, `GIGACHAT_CREDENTIALS` и доступ к общему FastAPI. В локальном игнорируемом `.env.telegram-runtime` задай `TELEGRAM_BACKEND_KEY` с отдельным случайным значением длиной от 32 символов, `TELEGRAM_BACKEND_MODULE` с абсолютным путём к каталогу `frontend/telegram-bot/backend` и `TELEGRAM_GIGACHAT_CA_FILE` с абсолютным путём к PEM-файлу сертификатов Минцифры. Сохрани ключ между перезапусками, чтобы бот узнавал существующие чаты.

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

По умолчанию используется `GigaChat-2-Max` и scope `GIGACHAT_API_PERS`. Настройки `GIGACHAT_MODEL`, `GIGACHAT_SCOPE`, `GIGACHAT_BASE_URL` и `GIGACHAT_TIMEOUT_SECONDS` поддерживаются через окружение. Для свободного разбора бот ждёт оценку GigaChat до 2,75 секунды вместе с OAuth и возможным повтором при HTTP 401. При таймауте или недоступном API бот задаёт вопрос из банка. Практика `/practice` использует настройки таймаута общего FastAPI. [Авторизация GigaChat API](https://developers.sber.ru/docs/ru/gigachat/api/reference/rest/post-token) · [Структурированные ответы](https://developers.sber.ru/docs/ru/gigachat/guides/structured-output)

Открой личный чат с ботом и отправь `/start`. Для long polling нужен один запущенный экземпляр и отсутствие активного webhook. [Telegram Bot API](https://core.telegram.org/bots/api#getupdates)

Для проверки самого Telegram без обращения к GigaChat:

```sh
node --env-file=.env frontend/telegram-bot/bot.mjs --telegram --mock
```

## Mini App

Укажи адрес уже размещённого сайта в локальном `.env.telegram-runtime` или в окружении запущенного бота.

```dotenv
TELEGRAM_MINI_APP_URL=https://workspace.example/
```

После перезапуска бот установит кнопку «Открыть ИФИ» в меню личного чата. Команда `/app` также отправит кнопку запуска. Telegram открывает сайт внутри приложения. Для сайта, который использует этот веб-шлюз, укажи его публичный домен в `TELEGRAM_WEB_ORIGIN` в окружении **веб-сервера**. В Mini App вход осуществляется тем же аккаунтом сайта, к которому привязан бот. [Telegram Mini Apps](https://core.telegram.org/bots/webapps#launching-mini-apps-from-the-menu-button)

Чтобы настроить только кнопку меню через BotFather, используй `/setmenubutton` и оставь `TELEGRAM_MINI_APP_URL` пустым. При пустом значении бот сохраняет настройки кнопки меню Telegram. Для возврата к меню команд очисти переменную, сбрось кнопку через `/setmenubutton` и перезапусти бота.

## Вход на сайт и привязка Telegram

Сайт работает из Next.js в `frontend/`. Используй тот же локальный ключ общего бэкенда. Пример запуска после подготовки FastAPI:

```powershell
Set-Location frontend
npm ci
npm run build
$env:NODE_EXTRA_CA_CERTS = 'C:\путь\к\сертификатам\gigachat-ca.pem'
node --env-file=../.env --env-file=../.env.telegram-runtime node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3000
```

Открой локальный сайт, создай аккаунт, затем нажми «Привязать Telegram» и «Открыть Telegram». В открывшемся чате нажми Start. Код действует 10 минут, после подтверждения его нельзя использовать с другим чатом. Для другого домена сайта задай `TELEGRAM_WEB_ORIGIN`, для другого бота задай `TELEGRAM_BOT_USERNAME`. [Ссылки с параметром запуска в Telegram](https://core.telegram.org/bots/features#deep-linking)

Связанный аккаунт и Telegram используют одну историю ходов и один учебный снимок в PostgreSQL. Если на сайте уже была активная задача, она остаётся текущей, а прежние сообщения из Telegram добавляются в историю. Если задача была только в боте, она открывается на сайте в том же состоянии. Веб периодически обновляет историю открытой вкладки.

Команда `/practice` запускает общую практику бинарного поиска через публичный API веб-приложения. У неё единая с FastAPI история, ревизия и карта семи навыков. Формулировки, которые принимает предметный валидатор, и доступные этапы зависят от общего модуля бинарного поиска.

Свободный разбор сохраняет выбранный предмет и текущий шаг, включая ожидающую проверку на другом примере. Повторная доставка одного обновления Telegram возвращает сохранённый ответ. [Архитектура проекта](../../docs/architecture.md) · [Контракты API](../../docs/contracts.md)

## Проверка

```sh
node --test frontend/telegram-bot/bot.test.mjs
```
