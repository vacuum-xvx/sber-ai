# Готовые шаблоны кода для хакатона Сбера

Этот файл содержит готовые к копированию компоненты и конфигурации на React, Tailwind CSS и Anime.js, стилизованные под экосистему Сбера.

---

## 1. Конфигурация Tailwind CSS (tailwind.config.js)

```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx,js,jsx}", "./index.html"],
  theme: {
    extend: {
      colors: {
        sber: {
          50: '#F0FDF4',
          100: '#DCFCE7',
          200: '#BBF7D0',
          300: '#86EFAC',
          400: '#4ADE80',
          500: '#21A038', // Основной фирменный зеленый Сбера
          600: '#16A34A',
          700: '#15803D',
          800: '#166534',
          900: '#14532D',
          darkBg: '#0C1014',     // Тёмный фон СберБанк Онлайн (Nova)
          darkCard: '#161B22',   // Тёмная карточка
          darkBorder: '#262C36', // Тёмный бордер
          mint: '#00C48C',       // Вспомогательный мятный градиента
          cyan: '#0284C7',       // Технологичный акцент экосистемы
        },
      },
      backgroundImage: {
        'sber-gradient': 'linear-gradient(135deg, #21A038 0%, #08A652 45%, #00C48C 100%)',
        'sber-gradient-full': 'linear-gradient(135deg, #10B981 0%, #21A038 40%, #0284C7 80%, #6366F1 100%)',
        'sber-radial-glow': 'radial-gradient(circle at 50% 0%, rgba(33, 160, 56, 0.22) 0%, transparent 70%)',
      },
      fontFamily: {
        sans: ['"Golos Text"', '"Inter"', 'system-ui', 'sans-serif'],
        display: ['"Manrope"', '"Plus Jakarta Sans"', 'sans-serif'],
      },
      borderRadius: {
        'sber-sm': '8px',
        'sber-md': '12px',
        'sber-lg': '16px',
        'sber-xl': '24px',
      },
      boxShadow: {
        'sber-glow': '0 0 25px -5px rgba(33, 160, 56, 0.35)',
        'sber-card': '0 8px 30px rgba(0, 0, 0, 0.08)',
      }
    },
  },
  plugins: [],
}
```

---

## 2. Официальная кнопка входа «Сбер ID» (React + Tailwind)

Соблюдает строгие требования портала разработчиков Сбера: отступы, пропорции знака, варианты текста и темы.

```tsx
import React from 'react';

interface SberIdButtonProps {
  variant?: 'green' | 'white' | 'dark' | 'outline';
  textType?: 'login' | 'register' | 'fill' | 'short';
  size?: 'md' | 'lg';
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
}

export const SberIdButton: React.FC<SberIdButtonProps> = ({
  variant = 'green',
  textType = 'login',
  size = 'md',
  onClick,
  className = '',
  disabled = false,
}) => {
  // Текстовые формулировки по гайдлайну developers.sber.ru
  const labelMap = {
    login: 'Войти со Сбер ID',
    register: 'Зарегистрироваться со Сбер ID',
    fill: 'Заполнить со Сбер ID',
    short: 'Сбер ID', // Допустимо только рядом с другими соцсетями!
  };

  const baseStyles =
    'relative inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 select-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none';

  const sizeStyles = {
    md: 'h-11 px-5 text-sm gap-2.5',
    lg: 'h-13 px-6 text-base gap-3',
  };

  const variantStyles = {
    green:
      'bg-[#21A038] text-white hover:bg-[#1C8A30] focus:ring-[#21A038] shadow-sm hover:shadow-md',
    white:
      'bg-white text-[#12161A] border border-gray-200 hover:bg-gray-50 focus:ring-gray-300 shadow-sm',
    dark:
      'bg-[#161B22] text-white border border-[#262C36] hover:bg-[#212832] focus:ring-gray-700',
    outline:
      'bg-transparent text-[#21A038] border-2 border-[#21A038] hover:bg-[#21A038]/10 focus:ring-[#21A038]',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      aria-label={labelMap[textType]}
    >
      {/* Фирменный знак Сбер (открытый круг с галочкой) */}
      <svg
        className="w-5 h-5 flex-shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2C6.477 2 2 6.477 2 12C2 17.523 6.477 22 12 22C17.523 22 22 17.523 22 12C22 10.45 21.64 8.98 21 7.68"
          stroke={variant === 'green' ? 'currentColor' : '#21A038'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M8.5 12.2L11 14.7L19.5 6.2"
          stroke={variant === 'green' ? 'currentColor' : '#21A038'}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{labelMap[textType]}</span>
    </button>
  );
};
```

---

## 3. Круговой лоадер Сбера (Sber Circular Loader)
*Инспирирован circleloaders.dominikakissi.com с градиентным треком Сбера:*

```tsx
import React from 'react';

export const SberCircleLoader: React.FC<{ size?: number; text?: string }> = ({
  size = 48,
  text,
}) => {
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="w-full h-full animate-spin" viewBox="0 0 50 50">
          <defs>
            <linearGradient id="sber-spinner-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#21A038" stopOpacity="1" />
              <stop offset="60%" stopColor="#00C48C" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Фоновый серый контур */}
          <circle
            cx="25"
            cy="25"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-gray-200 dark:text-gray-800"
          />
          {/* Вращающаяся дуга градиента */}
          <circle
            cx="25"
            cy="25"
            r="20"
            fill="none"
            stroke="url(#sber-spinner-grad)"
            strokeWidth="4"
            strokeDasharray="95"
            strokeDashoffset="25"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {text && <span className="text-xs font-medium text-gray-500 animate-pulse">{text}</span>}
    </div>
  );
};
```

---

## 4. Счётчик баланса и анимация списков на Anime.js

```typescript
import anime from 'animejs';

/**
 * Плавный прирост чисел (баланс, скоринг, бонусы СберСпасибо)
 */
export const animateNumberCount = (
  element: HTMLElement,
  targetValue: number,
  duration = 1200
) => {
  const obj = { count: 0 };
  anime({
    targets: obj,
    count: targetValue,
    round: 1,
    easing: 'easeOutExpo',
    duration: duration,
    update: () => {
      element.innerHTML = new Intl.NumberFormat('ru-RU').format(obj.count) + ' ₽';
    },
  });
};

/**
 * Каскадное появление карточек/списка транзакций
 */
export const animateStaggerCards = (selector: string) => {
  anime({
    targets: selector,
    translateY: [24, 0],
    opacity: [0, 1],
    delay: anime.stagger(80, { start: 100 }),
    easing: 'easeOutCubic',
    duration: 600,
  });
};
```

---

## 5. Карточка финансового дашборда (Sber Stat Card)
*Стиль uiable.com/admin-dashboard + solar-icons + shadcn/ui:*

```tsx
import React from 'react';

interface SberMetricCardProps {
  title: string;
  value: string;
  trend: string;
  isPositive?: boolean;
  subtext?: string;
  icon?: React.ReactNode;
}

export const SberMetricCard: React.FC<SberMetricCardProps> = ({
  title,
  value,
  trend,
  isPositive = true,
  subtext = 'по сравнению с прошлым месяцем',
  icon,
}) => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#161B22] p-5 border border-gray-100 dark:border-[#262C36] shadow-sm hover:shadow-md transition-shadow">
      {/* Мягкий градиентный акцент в углу */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-[#21A038]/10 via-transparent to-transparent pointer-events-none rounded-tr-2xl" />

      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</span>
        {icon && (
          <div className="p-2 rounded-xl bg-gray-50 dark:bg-gray-800 text-[#21A038]">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3">
        <div className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          {value}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center font-semibold px-2 py-0.5 rounded-full ${
            isPositive
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
              : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
          }`}
        >
          {isPositive ? '↑' : '↓'} {trend}
        </span>
        <span className="text-gray-400 truncate">{subtext}</span>
      </div>
    </div>
  );
};
```
