import React, { useState } from 'react';
import { ArrowRight, Sparkles, CheckCircle2, ShieldCheck } from 'lucide-react';
import { SolarIcon } from './SolarIcon';

interface LoginViewProps {
  onLogin: (name?: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Allow login even with empty fields as requested!
    onLogin(email.trim() ? email.split('@')[0] : 'Алексей К.');
  };

  return (
    <div className="min-h-screen w-screen flex items-center justify-center p-4 sm:p-6 bg-[#F4F6F8] dark:bg-[#0C1014] select-none">
      {/* Main Split-Screen Auth Card inspired by reference */}
      <div className="w-full max-w-4xl bg-white dark:bg-[#161B22] rounded-3xl shadow-2xl border border-gray-100 dark:border-[#262C36] overflow-hidden flex flex-col md:flex-row min-h-[580px]">
        {/* Left Column: Mascot & Brand World */}
        <div 
          className="md:w-1/2 p-8 sm:p-10 flex flex-col justify-between text-white relative overflow-hidden"
          style={{
            backgroundImage: `linear-gradient(145deg, rgba(16, 42, 26, 0.94) 0%, rgba(22, 59, 37, 0.90) 50%, rgba(12, 28, 18, 0.96) 100%), url('/assets/flow-mesh-005.jpg')`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* Top Brand Header */}
          <div className="flex items-center gap-2.5 relative z-10">
            <img
              src="/assets/sber.svg"
              alt="Сбер"
              className="w-8 h-8 rounded-full shadow-xs object-contain"
            />
            <span className="font-display font-bold text-lg tracking-tight text-white">
              Сбер.Тьютор
            </span>
          </div>

          {/* Center Mascot Presentation Card */}
          <div className="my-8 flex flex-col items-center text-center relative z-10">
            <div className="relative group">
              <div className="w-44 h-44 rounded-3xl overflow-hidden shadow-2xl ring-4 ring-[#21A038]/40 bg-white/10 backdrop-blur-md transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/assets/ifi-mascot-full.jpg"
                  alt="Маскот ИФИ"
                  className="w-full h-full object-cover scale-105"
                />
              </div>

              {/* Floating mascot badge */}
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#21A038] text-white text-xs font-bold shadow-md flex items-center gap-1.5 whitespace-nowrap">
                <SolarIcon name="stars-minimalistic-bold" className="w-3.5 h-3.5" />
                <span>Маскот ИФИ</span>
              </div>
            </div>

            <div className="mt-7 max-w-xs space-y-1.5">
              <h3 className="font-display font-bold text-xl text-white">
                Учись мыслить сам
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                Сократовский AI-тьютор для победы в олимпиадах и глубокого понимания точных наук.
              </p>
            </div>
          </div>

          {/* Bottom Social Proof / Students counter */}
          <div className="relative z-10 pt-4 border-t border-white/10 flex items-center gap-2.5 text-xs text-gray-300">
            <div className="flex -space-x-2">
              <div className="w-6 h-6 rounded-full bg-emerald-500 border border-white flex items-center justify-center font-bold text-[10px] text-white">
                АК
              </div>
              <div className="w-6 h-6 rounded-full bg-blue-500 border border-white flex items-center justify-center font-bold text-[10px] text-white">
                МВ
              </div>
              <div className="w-6 h-6 rounded-full bg-purple-500 border border-white flex items-center justify-center font-bold text-[10px] text-white">
                ДП
              </div>
            </div>
            <span className="font-medium">40 000+ студентов обучаются с ИФИ</span>
          </div>
        </div>

        {/* Right Column: Clean Auth Form (Sber ID, VK ID, Email) */}
        <div className="md:w-1/2 p-8 sm:p-10 flex flex-col justify-between bg-white dark:bg-[#161B22]">
          <div className="space-y-6">
            {/* Header */}
            <div>
              <h2 className="text-2xl font-display font-bold text-gray-900 dark:text-white">
                Вход в профиль
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Войди через экосистему для синхронизации прогресса
              </p>
            </div>

            {/* Single Sign-On Buttons: Sber ID + VK ID */}
            <div className="space-y-2.5">
              {/* Sber ID Official Button */}
              <button
                type="button"
                onClick={() => onLogin('Алексей К.')}
                className="w-full h-12 px-4 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white font-semibold text-xs transition-all shadow-md active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2.5"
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
                className="w-full h-12 px-4 rounded-xl bg-[#0077FF] hover:bg-[#0066DE] text-white font-semibold text-xs transition-all shadow-md active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2.5"
              >
                {/* Official VK Logo SVG */}
                <svg className="w-5 h-5 fill-white" viewBox="0 0 24 24">
                  <path d="M12.785 17.5c-6.19 0-9.722-4.24-9.87-11.3h3.095c.103 5.18 2.385 7.38 4.195 7.83V6.2h2.915v4.47c1.785-.19 3.65-2.22 4.28-4.47h2.915c-.49 2.76-2.53 4.8-3.99 5.64 1.46.68 3.79 2.45 4.67 5.66h-3.21c-.69-2.15-2.41-3.82-4.71-4.05v4.05h-.29z" />
                </svg>
                <span>Войти с VK ID</span>
              </button>
            </div>

            {/* Divider */}
            <div className="relative flex items-center justify-center">
              <div className="border-t border-gray-200 dark:border-gray-800 w-full" />
              <span className="bg-white dark:bg-[#161B22] px-3 text-[11px] text-gray-400 uppercase font-medium">
                или по логину
              </span>
            </div>

            {/* Form (Allows entering with empty fields into demo profile!) */}
            <form onSubmit={handleFormSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                  Email или логин
                </label>
                <input
                  type="text"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alexey@edu.sber.ru"
                  className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2.5 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Пароль
                  </label>
                  <a
                    href="#forgot"
                    onClick={(e) => e.preventDefault()}
                    className="text-[11px] text-[#21A038] hover:underline font-medium"
                  >
                    Забыли?
                  </a>
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2.5 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
                />
              </div>

              {/* Submit Button (Works with empty fields as requested!) */}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gray-900 dark:bg-white hover:bg-black dark:hover:bg-gray-100 text-white dark:text-gray-900 font-semibold text-xs transition-all shadow-md active:scale-[0.98] cursor-pointer mt-1"
              >
                Войти в профиль
              </button>
            </form>
          </div>

          {/* Quick Demo Hint */}
          <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between text-xs text-gray-400">
            <span>Демо-режим доступен в 1 клик</span>
            <button
              type="button"
              onClick={() => onLogin('Алексей К.')}
              className="text-[#21A038] hover:underline font-semibold text-xs cursor-pointer"
            >
              Войти как Алексей К. →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
