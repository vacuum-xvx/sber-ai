import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SolarIcon } from './SolarIcon';

interface LoginViewProps {
  onLogin: (name?: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Allow login even with empty fields into demo profile!
    onLogin(email.trim() ? email.split('@')[0] : 'Алексей К.');
  };

  return (
    <div className="flex min-h-dvh w-full flex-col items-center px-4 py-6 sm:p-8 bg-[#F4F6F8] dark:bg-[#0C1014] select-none">
      {/* Enlarged Auth Card (max-w-5xl, min-h-[640px], spacious & modern) */}
      <div className="my-auto w-full max-w-md md:max-w-5xl bg-white dark:bg-[#161B22] rounded-3xl shadow-sm md:shadow-xl border border-gray-200/75 dark:border-[#262C36] overflow-hidden flex flex-col md:flex-row md:min-h-[640px]">
        {/* Left Column: Sber Light Gradient Background with Large Ifi Mascot (No redundant subtitle!) */}
        <div 
          className="md:w-1/2 px-5 py-4 md:p-10 flex flex-col justify-between relative overflow-hidden text-gray-900 border-b md:border-b-0 md:border-r border-gray-200/50 dark:border-gray-800"
          style={{
            backgroundImage: `radial-gradient(ellipse at 50% 90%, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.4) 60%), url('/assets/sber-light-gradient.jpg')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* Top Brand Header */}
          <div className="flex items-center gap-3 relative z-10">
            <img
              src="/assets/sber.svg"
              alt=""
              className="size-8 md:size-9 rounded-full shadow-xs object-contain"
            />
            <span className="font-display font-bold text-lg md:text-xl tracking-tight text-gray-950">
              Сбер.Тьютор
            </span>
          </div>

          {/* Center Mascot Presentation Card (Large Ifi, Clean Title, NO bulky subtitle!) */}
          <div className="my-auto py-4 sm:py-6 hidden md:flex flex-col items-center text-center relative z-10">
            <div className="relative group">
              {/* Large Mascot Frame */}
              <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-3xl overflow-hidden shadow-2xl ring-4 ring-white/90 bg-white/30 backdrop-blur-md transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/assets/ifi-mascot-full.jpg"
                  alt="Маскот ИФИ"
                  loading="lazy"
                  className="w-full h-full object-cover scale-105"
                />
              </div>

              {/* Mascot badge */}
              <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-[#21A038] text-white text-xs font-bold shadow-lg flex items-center gap-1.5 whitespace-nowrap">
                <SolarIcon name="heart-bold" className="w-3.5 h-3.5 text-white" />
                <span>Маскот ИФИ</span>
              </div>
            </div>

            <div className="mt-7">
              <h3 className="font-display font-bold text-2xl text-gray-950">
                Учись мыслить сам
              </h3>
            </div>
          </div>

          {/* Bottom Social Proof */}
          <div className="relative z-10 pt-4 border-t border-black/10 hidden md:flex items-center gap-3 text-xs text-gray-700 font-medium">
            <div className="flex -space-x-2">
              <div className="w-7 h-7 rounded-full bg-emerald-600 border-2 border-white flex items-center justify-center font-bold text-[10px] text-white shadow-xs">
                АК
              </div>
              <div className="w-7 h-7 rounded-full bg-blue-600 border-2 border-white flex items-center justify-center font-bold text-[10px] text-white shadow-xs">
                МВ
              </div>
              <div className="w-7 h-7 rounded-full bg-purple-600 border-2 border-white flex items-center justify-center font-bold text-[10px] text-white shadow-xs">
                ДП
              </div>
            </div>
            <span>Более 40 000 студентов обучаются с ИФИ</span>
          </div>
        </div>

        {/* Right Column: Spacious Clean Auth Form */}
        <div className="md:w-1/2 p-5 md:p-10 flex flex-col justify-center bg-white dark:bg-[#161B22]">
          <div className="space-y-5 md:space-y-6">
            {/* Header (Clean, without subtitle!) */}
            <div>
              <h1 className="text-2xl md:text-3xl font-display font-bold text-gray-900 dark:text-white tracking-tight">
                Вход
              </h1>
            </div>

            {/* Single Sign-On Buttons: Sber ID + VK ID */}
            <div className="grid grid-cols-2 gap-2.5">
              {/* Sber ID Official Button — Clean Sber Logo directly on button (NO white ring wrapper!) */}
              <button
                type="button"
                onClick={() => onLogin('Алексей К.')}
                className="flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-gray-200 px-2.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-white dark:hover:bg-gray-800"
              >
                <img
                  src="/assets/sber.svg"
                  alt=""
                  className="size-5 rounded-full object-contain flex-shrink-0"
                />
                <span>Сбер ID</span>
              </button>

              {/* VK ID Official Button */}
              <button
                type="button"
                onClick={() => onLogin('Алексей К.')}
                className="flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-gray-200 px-2.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-white dark:hover:bg-gray-800"
              >
                <svg aria-hidden="true" className="size-5 shrink-0 fill-[#0077FF]" viewBox="0 0 24 24">
                  <path d="M12.785 17.5c-6.19 0-9.722-4.24-9.87-11.3h3.095c.103 5.18 2.385 7.38 4.195 7.83V6.2h2.915v4.47c1.785-.19 3.65-2.22 4.28-4.47h2.915c-.49 2.76-2.53 4.8-3.99 5.64 1.46.68 3.79 2.45 4.67 5.66h-3.21c-.69-2.15-2.41-3.82-4.71-4.05v4.05h-.29z" />
                </svg>
                <span>VK ID</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 before:h-px before:flex-1 before:bg-gray-200 after:h-px after:flex-1 after:bg-gray-200 dark:before:bg-gray-700 dark:after:bg-gray-700">
              или по логину
            </div>

            {/* Email / Password Form (Allows 1-click enter even with empty fields!) */}
            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="login-name" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Email или логин
                </label>
                <input
                  id="login-name"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alexey@edu.sber.ru"
                  className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Пароль
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="min-h-11 w-full rounded-xl bg-[#167C2A] px-4 font-semibold text-sm text-white transition-colors hover:bg-[#126622]"
              >
                Войти
              </button>
            </form>
          </div>

          <button
            type="button"
            onClick={() => onLogin('Алексей К.')}
            className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#EAF7EE] px-3 text-sm font-semibold text-[#147C2B] transition-colors hover:bg-[#D8F3E0] dark:bg-[#183124] dark:text-[#8FE0A5] dark:hover:bg-[#214431]"
          >
            Войти в демо без пароля
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
