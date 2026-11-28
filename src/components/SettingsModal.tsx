import React from 'react';
import { X, Moon, Sun, ShieldCheck, Sparkles, Check } from 'lucide-react';
import { UserProfile } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  isDarkMode,
  onToggleDarkMode,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-3xl w-full max-w-md p-6 shadow-2xl relative select-none">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Title */}
        <h3 className="font-display font-bold text-lg text-gray-900 dark:text-white mb-4">
          Профиль и настройки
        </h3>

        <div className="space-y-4">
          {/* Official Sber ID Linked Card using Official SVG */}
          <div className="p-4 rounded-2xl bg-[#EAF7EE] dark:bg-[#153422] border border-[#21A038]/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src="/assets/sber-id-full.svg"
                alt="Сбер ID"
                className="h-7 w-auto object-contain"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-gray-900 dark:text-white">
                    Аккаунт верифицирован
                  </span>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#21A038]" />
                </div>
                <div className="text-[11px] text-gray-600 dark:text-gray-300">
                  {user.name} (ID: 84920491)
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-[#21A038] bg-white dark:bg-black/40 px-2 py-1 rounded-lg border border-[#21A038]/20">
              {user.sberSpasiboBonus} бонусов
            </span>
          </div>

          {/* Theme Selector */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
              Тема оформления интерфейса
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => isDarkMode && onToggleDarkMode()}
                className={`py-3 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  !isDarkMode
                    ? 'border-[#21A038] bg-[#EAF7EE] text-[#12461D] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Светлая тема</span>
              </button>

              <button
                type="button"
                onClick={() => !isDarkMode && onToggleDarkMode()}
                className={`py-3 px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isDarkMode
                    ? 'border-[#21A038] bg-[#183124] text-[#8FE0A5] font-bold shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
                }`}
              >
                <Moon className="w-4 h-4 text-emerald-400" />
                <span>Nova Dark</span>
              </button>
            </div>
          </div>

          {/* AI Model Preference */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
              Модель ИИ-наставника
            </label>
            <div className="p-3 rounded-xl border border-[#21A038]/40 bg-[#EAF7EE]/40 dark:bg-[#183124]/40 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#21A038]" />
                <div>
                  <div className="font-semibold text-gray-900 dark:text-white">
                    GigaChat Edu 3.0 Pro
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400">
                    Оптимизирована для алгоритмов, олимпиад и школьной программы
                  </div>
                </div>
              </div>
              <Check className="w-4 h-4 text-[#21A038]" />
            </div>
          </div>

          {/* Socratic Prompting Slider */}
          <div>
            <div className="flex justify-between text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              <span>Степень строгости Сократа</span>
              <span className="text-[#21A038] font-mono">Умеренная</span>
            </div>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mb-2">
              Тьютор не дает готовых ответов, а разбивает сложные задачи на микро-шаги.
            </p>
          </div>

          {/* Close Action */}
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 font-semibold text-xs transition-colors cursor-pointer mt-2"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
