# Aporia AI в Telegram

В Telegram тьютор использует GigaChat, чтобы подобрать следующий наводящий вопрос. `/start`, `/help` и кнопка «Предметы» открывают выбор математики, физики и информатики. После выбора можно прислать условие или назвать тему. Контекст каждого личного чата хранится до перезапуска. `/hint` помогает с текущим шагом, `/reset` сбрасывает задачу и открывает выбор предмета.

После текстовой реплики бот отправляет «Подбираю вопрос…» и заменяет его ответом. «Пифагоровы штаны» открывают разбор рисунка к теореме Пифагора. У короткого ответа вроде «12» бот уточняет, что обозначает число в текущей задаче. [Редактирование сообщений в Telegram Bot API](https://core.telegram.org/bots/api#editmessagetext)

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

Обработчик хода передаётся в Telegram-транспорт отдельно. Тьютор хранит предмет и тему, а GigaChat получает их вместе с условием, текущей репликой и до двух предыдущих ходов. Модель возвращает тип подсказки. Тьютор выбирает текст из подходящего банка вопросов. При ошибке API или неизвестном типе бот задаёт запасной вопрос по той же теме.

После появления общего API сессий Telegram-транспорт сможет создавать сессию через `POST /api/sessions` и отправлять ходы через `POST /api/sessions/{session_id}/messages`. Тогда веб и Telegram будут использовать общий LangGraph, предметную проверку и хранение в PostgreSQL. [Архитектура проекта](../../docs/architecture.md) · [Контракты API](../../docs/contracts.md)

## Проверка

```sh
node --test frontend/telegram-bot/bot.test.mjs
```
