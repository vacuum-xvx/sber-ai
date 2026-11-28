# Aporia AI в Telegram

В Telegram тьютор использует GigaChat, чтобы подобрать следующий наводящий вопрос. Контекст каждого личного чата хранится отдельно в памяти до перезапуска. Команды `/start` и `/help` показывают справку, `/hint` помогает продолжить текущий шаг, `/reset` начинает новую задачу.

## Запуск без токена

Из корня репозитория с Node.js 22 или новее:

```sh
node frontend/telegram-bot/bot.mjs
```

Введи условие задачи, например «Найти число в отсортированном массиве». После вопроса бота попробуй «Дай готовый код», затем предложи свой первый шаг. Для выхода нажми Ctrl+C. Реплики локального мока помечены «[Мок тьютора]».

## Запуск в Telegram

Для запуска нужны `TELEGRAM_BOT_TOKEN` и `GIGACHAT_CREDENTIALS` из локального окружения. Команда ниже читает `.env` в корне проекта. Оставляй изменения с ключами локально.

Укажи путь к PEM-файлу с сертификатами Минцифры через `NODE_EXTRA_CA_CERTS` перед запуском Node.js. Пример для PowerShell. [Сертификаты для GigaChat API](https://developers.sber.ru/docs/ru/gigachat/certificates)

```powershell
$env:NODE_EXTRA_CA_CERTS = 'C:\путь\к\сертификатам\gigachat-ca.pem'
node --env-file=.env frontend/telegram-bot/bot.mjs --telegram
```

По умолчанию используется `GigaChat-3-Lightning` и scope `GIGACHAT_API_PERS`. Настройки `GIGACHAT_MODEL`, `GIGACHAT_SCOPE`, `GIGACHAT_BASE_URL` и `GIGACHAT_TIMEOUT_SECONDS` поддерживаются через окружение. Бот кэширует OAuth-токен до истечения срока и повторяет запрос один раз при HTTP 401. [Авторизация GigaChat API](https://developers.sber.ru/docs/ru/gigachat/api/reference/rest/post-token)

Открой личный чат с ботом и отправь `/start`. Для long polling нужен один запущенный экземпляр и отсутствие активного webhook. [Telegram Bot API](https://core.telegram.org/bots/api#getupdates)

Для проверки самого Telegram без обращения к GigaChat:

```sh
node --env-file=.env frontend/telegram-bot/bot.mjs --telegram --mock
```

## Связь с веб-приложением

Обработчик хода передаётся в Telegram-транспорт отдельно. Сейчас GigaChat получает условие, текущую реплику и до двух предыдущих ходов и возвращает идентификатор типа подсказки. Тьютор выбирает текст из банка вопросов. При ошибке API или неизвестном идентификаторе бот задаёт запасной вопрос.

После появления общего API сессий Telegram-транспорт сможет создавать сессию через `POST /api/sessions` и отправлять ходы через `POST /api/sessions/{session_id}/messages`. Тогда веб и Telegram будут использовать общий LangGraph, предметную проверку и хранение в PostgreSQL. [Архитектура проекта](../../docs/architecture.md) · [Контракты API](../../docs/contracts.md)

## Проверка

```sh
node --test frontend/telegram-bot/bot.test.mjs
```
