import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { UserProfile } from '../types';
import { SolarIcon } from './SolarIcon';
import { HelpTip } from './ui/HelpTip';
import { TelegramAccount, type TelegramLesson } from './TelegramAccount';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  activeSessionId?: string;
  onResumeTelegram: (lesson: TelegramLesson) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  user,
  isDarkMode,
  onToggleDarkMode,
  activeSessionId,
  onResumeTelegram,
}) => {
  const [socraticLevel, setSocraticLevel] = useState<'soft' | 'moderate' | 'strict'>('moderate');

  if (!isOpen) return null;

  // Meaningful, tailored Solar Icons for Socratic strictness
  const socraticOptions = [
    {
      id: 'soft',
      title: 'Мягкий наставник',
      desc: 'Подробные наводящие фразы и мини-подсказки на каждом шаге',
      icon: 'hand-heart-bold',
      tag: 'Для начинающих',
    },
    {
      id: 'moderate',
      title: 'Умеренная строгость',
      desc: 'Баланс вопросов и подсказок только при повторных затруднениях',
      icon: 'compass-bold',
      tag: 'Рекомендуется',
    },
    {
      id: 'strict',
      title: 'Строгий Сократ',
      desc: 'Только встречные вопросы. Готовые формулы и ответы заблокированы',
      icon: 'diploma-verified-bold',
      tag: 'Для олимпиадников',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      {/* Spacious Modal Container (max-w-2xl, generous padding) */}
      <div className="bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl relative select-none max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-2 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title="Закрыть"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Title — Clean, without verbose subtitle */}
        <div className="mb-6">
          <h3 className="font-display font-bold text-xl sm:text-2xl text-gray-900 dark:text-white">
            Профиль и настройки обучения
          </h3>
        </div>

        <div className="space-y-6">
          {/* Official Sber ID Linked Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#EAF7EE] dark:bg-[#153422] border border-[#21A038]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/sber-id-full.svg"
                alt="Сбер ID"
                className="h-8 w-auto object-contain flex-shrink-0"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-sm text-gray-900 dark:text-white">
                    Аккаунт верифицирован
                  </span>
                  <SolarIcon name="shield-check-bold" className="w-4 h-4 text-[#21A038]" />
                  <HelpTip text="Сбер ID обеспечивает сквозную авторизацию и начисление бонусов СберСпасибо за успешные решения." />
                </div>
                <div className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                  {user.name} <span className="text-gray-400">· ID: 84920491</span>
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 bg-white dark:bg-black/40 px-3 py-1.5 rounded-xl border border-[#21A038]/20 self-start sm:self-center shadow-xs">
              <SolarIcon name="cup-first-bold" className="w-4 h-4 text-[#21A038]" />
              <span className="text-xs font-bold text-gray-900 dark:text-white">
                {user.sberSpasiboBonus}
              </span>
              <span className="text-[11px] font-medium text-[#21A038]">бонусов</span>
            </div>
          </div>

          <TelegramAccount sessionId={activeSessionId} onResume={onResumeTelegram} />

          {/* Interactive Socratic Strictness Selector with Tailored Solar Icons */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider">
                  Степень строгости Сократа
                </label>
                <HelpTip text="Определяет строгость тьютора: от мягких пояснений до чистого сократического метода без готовых формул." />
              </div>
              <span className="text-xs font-semibold text-[#21A038]">
                {socraticOptions.find((o) => o.id === socraticLevel)?.title}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {socraticOptions.map((opt) => {
                const isSelected = socraticLevel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSocraticLevel(opt.id as any)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#21A038] bg-[#EAF7EE]/60 dark:bg-[#183124] shadow-sm ring-2 ring-[#21A038]/25'
                        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#1A202A] hover:border-gray-300 dark:hover:border-gray-600'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <div className={`p-2 rounded-xl flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-[#21A038] text-white shadow-xs'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                        }`}>
                          <SolarIcon name={opt.icon} className="w-4 h-4" />
                        </div>
                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-[#21A038] text-white flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                      </div>
                      <div className="font-semibold text-xs text-gray-900 dark:text-white">
                        {opt.title}
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-snug">
                        {opt.desc}
                      </p>
                    </div>

                    <span className="mt-3 inline-block text-[10px] font-semibold text-[#21A038]">
                      {opt.tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Theme Selector with Solar Icons (Светлая и Тёмная темы) */}
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <label className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider">
                Тема оформления интерфейса
              </label>
              <HelpTip text="Поддерживаются официальные темы оформления Сбера: светлая и тёмная." />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => isDarkMode && onToggleDarkMode()}
                className={`py-3 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                  !isDarkMode
                    ? 'border-[#21A038] bg-[#EAF7EE] text-[#12461D] shadow-xs ring-2 ring-[#21A038]/20'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <SolarIcon name="sun-2-bold" className="w-4 h-4 text-amber-500" />
                <span>Светлая тема</span>
              </button>

              <button
                type="button"
                onClick={() => !isDarkMode && onToggleDarkMode()}
                className={`py-3 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                  isDarkMode
                    ? 'border-[#21A038] bg-[#183124] text-[#8FE0A5] shadow-xs ring-2 ring-[#21A038]/20'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <SolarIcon name="moon-bold" className="w-4 h-4 text-emerald-400" />
                <span>Тёмная тема</span>
              </button>
            </div>
          </div>

          {/* AI Model Preference */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <label className="text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider">
                Модель ИИ-наставника
              </label>
              <HelpTip text="Модель GigaChat Edu 3.0 Pro обучена математике, алгоритмам и олимпиадной логике." />
            </div>
            <div className="p-3.5 rounded-xl border border-[#21A038]/40 bg-[#EAF7EE]/30 dark:bg-[#183124]/30 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <SolarIcon name="cpu-bolt-bold" className="w-4 h-4 text-[#21A038]" />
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

          {/* Close Action Button */}
          <div className="pt-2">
            <button
              onClick={onClose}
              className="w-full py-3 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white font-semibold text-xs transition-all cursor-pointer shadow-md active:scale-[0.99]"
            >
              Сохранить и закрыть
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
