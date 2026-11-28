import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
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
    <div className="min-h-screen w-screen flex items-center justify-center p-4 sm:p-8 bg-[#F4F6F8] dark:bg-[#0C1014] select-none">
      {/* Enlarged Auth Card (max-w-5xl, min-h-[660px], spacious & modern) */}
      <div className="w-full max-w-5xl bg-white dark:bg-[#161B22] rounded-[32px] shadow-2xl border border-gray-100 dark:border-[#262C36] overflow-hidden flex flex-col md:flex-row min-h-[660px]">
        {/* Left Column: Sber Light Gradient Background with Much Larger Ifi Mascot */}
        <div 
          className="md:w-1/2 p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden text-gray-900 border-b md:border-b-0 md:border-r border-gray-200/50 dark:border-gray-800"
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
              alt="Сбер"
              className="w-9 h-9 rounded-full shadow-xs object-contain"
            />
            <span className="font-display font-bold text-xl tracking-tight text-gray-950">
              Сбер.Тьютор
            </span>
          </div>

          {/* Center Mascot Presentation Card — Significantly Enlarged Ifi */}
          <div className="my-8 flex flex-col items-center text-center relative z-10">
            <div className="relative group">
              {/* Much Larger Mascot Frame (w-64 h-64 sm:w-72 sm:h-72) */}
              <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-3xl overflow-hidden shadow-2xl ring-4 ring-white/90 bg-white/30 backdrop-blur-md transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/assets/ifi-mascot-full.jpg"
                  alt="Маскот ИФИ"
                  className="w-full h-full object-cover scale-105"
                />
              </div>

              {/* Floating mascot badge */}
              <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-[#21A038] text-white text-xs font-bold shadow-lg flex items-center gap-1.5 whitespace-nowrap">
                <SolarIcon name="heart-bold" className="w-3.5 h-3.5 text-white" />
                <span>Маскот ИФИ</span>
              </div>
            </div>

            <div className="mt-8 max-w-sm space-y-2">
              <h3 className="font-display font-bold text-2xl text-gray-950">
                Учись мыслить сам
              </h3>
              <p className="text-sm text-gray-700 leading-relaxed font-medium">
                Сократовский AI-тьютор для победы в олимпиадах и глубокого понимания точных наук.
              </p>
            </div>
          </div>

          {/* Bottom Social Proof */}
          <div className="relative z-10 pt-4 border-t border-black/10 flex items-center gap-3 text-xs text-gray-700 font-medium">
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
            <span>Более 40 000 студентов решают задачи с ИФИ</span>
          </div>
        </div>

        {/* Right Column: Spacious Clean Auth Form */}
        <div className="md:w-1/2 p-8 sm:p-12 flex flex-col justify-between bg-white dark:bg-[#161B22]">
          <div className="space-y-7">
            {/* Header */}
            <div>
              <h2 className="text-3xl font-display font-bold text-gray-900 dark:text-white tracking-tight">
                Вход в систему
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1.5">
                Синхронизируй прогресс занятий и получай бонусы СберСпасибо
              </p>
            </div>

            {/* Single Sign-On Buttons: Sber ID + VK ID */}
            <div className="space-y-3">
              {/* Sber ID Official Button */}
              <button
                type="button"
                onClick={() => onLogin('Алексей К.')}
                className="w-full h-13 px-5 rounded-2xl bg-[#21A038] hover:bg-[#1a852e] text-white font-semibold text-sm transition-all shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer flex items-center justify-center gap-3"
              >
                <img
                  src="/assets/sber.svg"
                  alt="Сбер"
                  className="w-5 h-5 rounded-full object-contain brightness-0 invert"
                />
                <span>Войти со Сбер ID</span>
              </button>

              {/* VK ID Official Button */}
              <button
                type="button"
                onClick={() => onLogin('Алексей К.')}
                className="w-full h-13 px-5 rounded-2xl bg-[#0077FF] hover:bg-[#0066DE] text-white font-semibold text-sm transition-all shadow-md hover:shadow-lg active:scale-[0.98] cursor-pointer flex items-center justify-center gap-3"
              >
                <svg className="w-5 h-5 fill-white" viewBox="0 0 24 24">
                  <path d="M12.785 17.5c-6.19 0-9.722-4.24-9.87-11.3h3.095c.103 5.18 2.385 7.38 4.195 7.83V6.2h2.915v4.47c1.785-.19 3.65-2.22 4.28-4.47h2.915c-.49 2.76-2.53 4.8-3.99 5.64 1.46.68 3.79 2.45 4.67 5.66h-3.21c-.69-2.15-2.41-3.82-4.71-4.05v4.05h-.29z" />
                </svg>
                <span>Войти с VK ID</span>
              </button>
            </div>

            {/* Clean Subtle Divider (NO awkward text!) */}
            <div className="relative flex items-center justify-center my-3">
              <div className="border-t border-gray-100 dark:border-gray-800 w-full" />
            </div>

            {/* Email / Password Form (Allows 1-click enter even with empty fields!) */}
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
                  Email или логин
                </label>
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alexey@edu.sber.ru"
                  className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Пароль
                  </label>
                  <a
                    href="#forgot"
                    onClick={(e) => e.preventDefault()}
                    className="text-xs text-[#21A038] hover:underline font-medium"
                  >
                    Забыли пароль?
                  </a>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-gray-950 dark:bg-white hover:bg-black dark:hover:bg-gray-100 text-white dark:text-gray-950 font-semibold text-sm transition-all shadow-md active:scale-[0.98] cursor-pointer mt-2"
              >
                Войти в профиль
              </button>
            </form>
          </div>

          {/* Quick 1-click Demo Hint */}
          <div className="mt-8 pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-400">
            <span>Демо-режим без пароля</span>
            <button
              type="button"
              onClick={() => onLogin('Алексей К.')}
              className="text-[#21A038] hover:underline font-bold text-xs cursor-pointer"
            >
              Войти как Алексей К. →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
