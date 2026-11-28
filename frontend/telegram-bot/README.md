# Aporia AI в Telegram

Отправь `/start`, чтобы открыть клавиатуру чата с кнопками «Математика», «Физика», «Информатика» и «Новая задача». После выбора можно прислать условие или назвать тему. Контекст каждого личного чата хранится до перезапуска. Команда `/hint` помогает с текущим шагом, а «Новая задача» и `/reset` сбрасывают разбор. [Клавиатура чата в Telegram Bot API](https://core.telegram.org/bots/api#replykeyboardmarkup)

После текстовой реплики бот отправляет «Подбираю вопрос…» и заменяет его ответом. Следующий вопрос зависит от предложенного шага. Например, если ученик сложил длины катетов, бот просит сравнить длины и площади квадратов на рисунке. Когда ученик обосновал решение, бот предлагает короткую проверку на другом примере. Успешная проверка завершает разбор. [Редактирование сообщений в Telegram Bot API](https://core.telegram.org/bots/api#editmessagetext)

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

По умолчанию используется `GigaChat-2-Max` и scope `GIGACHAT_API_PERS`. Настройки `GIGACHAT_MODEL`, `GIGACHAT_SCOPE`, `GIGACHAT_BASE_URL` и `GIGACHAT_TIMEOUT_SECONDS` поддерживаются через окружение. Для оценки нужна модель со структурированным выводом. Бот кэширует OAuth-токен до истечения срока и повторяет запрос один раз при HTTP 401. [Авторизация GigaChat API](https://developers.sber.ru/docs/ru/gigachat/api/reference/rest/post-token) · [Структурированные ответы](https://developers.sber.ru/docs/ru/gigachat/guides/structured-output)

Открой личный чат с ботом и отправь `/start`. Для long polling нужен один запущенный экземпляр и отсутствие активного webhook. [Telegram Bot API](https://core.telegram.org/bots/api#getupdates)

Для проверки самого Telegram без обращения к GigaChat:

```sh
node --env-file=.env frontend/telegram-bot/bot.mjs --telegram --mock
```

## Связь с веб-приложением

Обработчик хода передаётся в Telegram-транспорт отдельно. GigaChat получает предмет, тему, условие, последний ответ и до двух предыдущих ходов. Модель возвращает оценку хода или конкретный аспект для уточнения по схеме с закрытым списком вариантов. Тьютор выбирает текст из банка вопросов. При ошибке API или неизвестном типе бот задаёт запасной вопрос по теме и сохраняет этап разбора.

Telegram пока ведёт разбор самостоятельно по трём предметам. Сессионный API веб-приложения рассчитан на модуль бинарного поиска. Для совместного хранения прогресса и предметной проверки Telegram-адаптеру понадобится интеграция с `POST /api/sessions` и `POST /api/sessions/{session_id}/messages`. [Архитектура проекта](../../docs/architecture.md) · [Контракты API](../../docs/contracts.md)

## Проверка

```sh
node --test frontend/telegram-bot/bot.test.mjs
```
