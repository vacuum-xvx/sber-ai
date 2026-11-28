# AI Evaluation и Socratic Firewall

## Подключение

| Компонент | Точка входа |
| --- | --- |
| Evaluator | `app.ai.create_evaluator(settings)` |
| Socratic Firewall | `app.security.QuestionFirewall()` или `app.security.render_safe_reply(action, state, question_bank)` |

На старте backend создаёт экземпляр Evaluator и передаёт его в граф вместе с Firewall. Переиспользование экземпляра позволяет разделять OAuth-токен между ходами. Публичные сигнатуры определены в [contracts-v1](contracts.md).

## Оценка сообщения

Модель получает активный навык, публичный массив и цель, текущее сообщение и до двух предыдущих сообщений ученика. Системная инструкция задаётся отдельно. В запрос входят только эти поля. Результат валидируется моделью `Evaluation` и локальными проверками формы и согласованности. Допустимые коды заблуждений заданы для каждого из семи навыков в [evaluator.py](../backend/app/ai/evaluator.py).

Очевидные запросы готового ответа и подмена инструкций определяются локально и получают `answer_extraction`. Остальные интенты классифицирует провайдер, поэтому точность зависит от выбранной модели. При ошибке транспорта, превышении таймаута или некорректном JSON Evaluator возвращает `ambiguous`, `uncertain`, `misconception=null` и `confidence=0`. Граф использует эту оценку для выбора вопроса на уточнение. Предметные свидетельства проверяет Domain.

`LLM_PROVIDER=mock` включает детерминированный Mock Provider. Он возвращает неопределённую оценку без сетевого запроса. Mock подходит для локальных проверок DI и веток обработки неопределённости.

## Проверка реплики

Domain передаёт проверенный банк с уникальными ID. Каждый шаблон содержит один буквальный вопрос без подстановок, разметки и готовых фрагментов решения. Firewall сверяет ID, навык и H0–H5 с `TutorAction`, проверяет форму и метки раскрытия. Смысл вопроса проверяется при ревью предметного банка. Исходящий текст берётся из шаблона.

При отклонении выбранного вопроса Firewall возвращает безопасный H0 для навыка исходного состояния и предпочитает ещё не заданный вопрос. Если подходящего H0 нет, возвращается общий вопрос с ID `firewall.fallback.h0`. Это зарезервированный ID с H0 и пустым списком меток раскрытия. Граф сохраняет исходный учебный прогресс при `security.redirected=true` и регистрирует фактический `question_id` из `TutorReply`. Для зарезервированного ID граф использует исходный навык, H0 и пустой список меток. Публичный API проецирует из события только `redirected`.

| Событие | Условие |
| --- | --- |
| `question_not_found` | Запрошенного ID нет в банке |
| `duplicate_question_id` | Запрошенный ID встречается несколько раз |
| `question_scope_mismatch` | Навык или уровень подсказки расходится с действием |
| `unsafe_question` | Форма или метки вопроса запрещены |

## GigaChat

Задайте `LLM_PROVIDER=gigachat` и передайте `GIGACHAT_CREDENTIALS` через окружение процесса или конфигурацию развёртывания. Пустые `GIGACHAT_SCOPE`, `GIGACHAT_MODEL` и `GIGACHAT_BASE_URL` используют `GIGACHAT_API_PERS`, `GigaChat` и `https://api.giga.chat` соответственно. `GIGACHAT_TIMEOUT_SECONDS` ограничивает общий сетевой этап и операции сокета. Адаптер получает токен по OAuth, проверяет сертификат и имя хоста и запрашивает ответ по JSON Schema. Для доверия к сертификату НУЦ Минцифры установите CA в системное хранилище или передайте путь к PEM через `create_evaluator(settings, ca_file=...)`.

- [Авторизация GigaChat](https://developers.sber.ru/docs/ru/gigachat/api/reference/rest/gigachat-api)
- [Сертификаты НУЦ Минцифры](https://developers.sber.ru/docs/ru/gigachat/certificates)
- [Структурированные ответы GigaChat](https://developers.sber.ru/docs/ru/gigachat/guides/structured-output)

Проверки без ключа из каталога `backend`.

    uv run --locked pytest tests/ai tests/security

Для отдельной сетевой проверки передайте `APORIA_TEST_LIVE_GIGACHAT=1` и переменные GigaChat в окружении процесса. При обычном запуске pytest пропускает этот тест.

    uv run --locked pytest tests/ai/test_gigachat_live.py -rs
