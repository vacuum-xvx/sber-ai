# Руководство по бренду и дизайн-системам Сбера

Данный справочник содержит официальные спецификации, ссылки, палитры и правила использования визуального стиля и дизайн-систем Сбера.

---

## 1. Официальные источники и приоритет

| Приоритет | Источник / Домен | Назначение |
|---|---|---|
| **P1** | [sber.ru](https://www.sber.ru) / [sberbank.ru](https://www.sberbank.ru) | Главный портал, пресс-центр, официальные правила использования товарных знаков |
| **P1** | [developers.sber.ru](https://developers.sber.ru) | Официальный портал разработчиков: Сбер ID, SberPay, GigaChat API, SmartMarket, SDK |
| **P1** | [plasma.sberdevices.ru](https://plasma.sberdevices.ru) | Дизайн-система Plasma: компоненты, документация, Storybook, токены |
| **P1** | [github.com/salute-developers/plasma](https://github.com/salute-developers/plasma) | Исходный код Plasma UI (`@salutejs/plasma-ui`, `plasma-tokens`, `plasma-web`, `plasma-icons`) |
| **P2** | [rabota.sber.ru](https://rabota.sber.ru) | HR-бренд Сбера, гайдлайны для спецпроектов |
| **P3** | Публичные дизайн-библиотеки (*Два клика*, архивные PDF 2020) | Архивы брендбука после ребрендинга 2020 года (только как справочник) |

> [!WARNING]
> Никогда не используйте материалы Сбербанка до ребрендинга сентября 2020 года (старый темно-зеленый круглый логотип со словом «СБЕРБАНК»). Актуальный бренд — **СБЕР** с открытым градиентным кругом и динамической галочкой.

---

## 2. Фирменный стиль и палитра Сбера

### Основные цвета (Brand Colors)

```css
:root {
  /* Фирменный зеленый Сбера (Primary Brand Green) */
  --sber-primary: #21A038;
  --sber-primary-hover: #1b852e;
  --sber-primary-active: #166e26;

  /* Градиент Сбера (Ecosystem Dynamic Gradient) */
  --sber-gradient-green: linear-gradient(135deg, #21A038 0%, #08A652 50%, #00C48C 100%);
  --sber-gradient-full: linear-gradient(135deg, #10B981 0%, #21A038 35%, #0284C7 80%, #6366F1 100%);
  
  /* Фоновые цвета — Светлая тема */
  --sber-bg-light-primary: #FFFFFF;
  --sber-bg-light-secondary: #F4F6F9;
  --sber-bg-light-tertiary: #E8ECEF;
  --sber-text-light-primary: #12161A;
  --sber-text-light-secondary: #626C77;

  /* Фоновые цвета — Тёмная тема (Nova / Sber Dark) */
  --sber-bg-dark-primary: #0C1014;
  --sber-bg-dark-secondary: #161B22;
  --sber-bg-dark-tertiary: #212832;
  --sber-text-dark-primary: #FFFFFF;
  --sber-text-dark-secondary: #8C95A0;

  /* Функциональные цвета */
  --sber-success: #24A148;
  --sber-warning: #FF9900;
  --sber-error: #DA1E28;
  --sber-info: #0072C6;
}
```

### Градиенты и карточки
- **Фоновый градиент для Hero/Dark:** `radial-gradient(ellipse at top, rgba(33, 160, 56, 0.15), transparent 70%), #0C1014`
- **Стеклянная карточка (Glassmorphism):**
  - Светлая: `background: rgba(255, 255, 255, 0.85); backdrop-filter: blur(12px); border: 1px solid rgba(0, 0, 0, 0.08);`
  - Тёмная: `background: rgba(22, 27, 34, 0.75); backdrop-filter: blur(16px); border: 1px solid rgba(255, 255, 255, 0.1);`

---

## 3. Типографика

- **Официальный шрифт:** Семейство **SB Sans** (SB Sans Text, SB Sans Display, SB Sans Interface).
- **Лицензия:** Проприетарный шрифт Сбера, предоставляется партнерам по запросу через портал `developers.sber.ru` или `sberid@sber.ru`.
- **Рекомендованные открытые альтернативы (Web & Hackathon Fallbacks):**
  1. **Golos Text** (Google Fonts / TypeType) — максимально приближен по пропорциям, открытой апертуре и нейтральности к современным российским финтех-гарнитурам.
  2. **Inter** (Google Fonts) — стандарт для data-heavy интерфейсов и админок.
  3. **Manrope** (Google Fonts / Fontshare) — современный геометрический гротеск, отлично передает технологичный и дружелюбный тон.
  4. **Plus Jakarta Sans** (Google Fonts) — идеален для привлекательных Hero-заголовков.

```css
font-family: "SB Sans Text", "Golos Text", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
```

---

## 4. Дизайн-системы Сбера

### А. Nova (СберБанк Онлайн)
- **Целевая аудитория:** Веб-версия СберБанк Онлайн, мобильные приложения iOS/Android, сервисы экосистемы для физлиц и бизнеса.
- **Характеристики:**
  - Поддержка строгой доступности WCAG AA (контрастность текста не менее 4.5:1).
  - Полноценная светлая и тёмная тема.
  - Токены для скруглений (border-radius: 8px, 12px, 16px, 24px).
  - Четкая сетка (8px baseline grid).

### Б. Plasma (Salute Developers / Canvas Apps / Web)
- **Целевая аудитория:** Смартаппы Canvas App в ассистентах «Салют», смарт-устройства (SberBox, SberPortal), b2b/b2c веб-приложения.
- **Пакеты npm:**
  - `@salutejs/plasma-ui` — базовые компоненты интерфейса (кнопки, инпуты, шторки, списки).
  - `@salutejs/plasma-web` — веб-ориентированная версия компонентов.
  - `@salutejs/plasma-tokens` / `@salutejs/plasma-themes` — цветовые палитры, шрифты, отступы.
  - `@salutejs/plasma-icons` — векторные SVG-иконки.
- **Репозиторий:** `github.com/salute-developers/plasma`

### В. Сбер ID (Sber ID Guidelines)
- **Официальная документация:** `https://developers.sber.ru/docs/ru/sber-id/design-guide`
- **Строгие правила:**
  1. **Текст кнопки:** «Войти со Сбер ID», «Войти по Сбер ID», «Зарегистрироваться со Сбер ID». Сокращение «Сбер ID» допускается **только** в ряду аналогичных кнопок (Яндекс, Google, VK).
  2. **Охранные поля:** вокруг логотипа отступ равен размеру самого знака.
  3. **Иконка сервиса:** квадратная иконка партнера 144×144 px (PNG, до 10 Кб).
  4. **Цветовые варианты:** светлая кнопка (зеленый/белый), темная кнопка, прозрачная контурная.
