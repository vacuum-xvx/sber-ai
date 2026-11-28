import React, { useState } from 'react';
import { 
  HeartHandshake, 
  Compass, 
  GraduationCap, 
  Check, 
  Sun, 
  Moon, 
  Sparkles, 
  Save, 
  LogOut 
} from 'lucide-react';
import { UserProfile } from '../types';
import { SolarIcon } from './SolarIcon';
import { HelpTip } from './ui/HelpTip';
import { TelegramAccount, type TelegramLesson } from './TelegramAccount';

interface ProfileViewProps {
  user: UserProfile;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onLogout?: () => void;
  activeSessionId?: string;
  onResumeTelegram: (lesson: TelegramLesson) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  isDarkMode,
  onToggleDarkMode,
  onLogout,
  activeSessionId,
  onResumeTelegram,
}) => {
  const [socraticLevel, setSocraticLevel] = useState<'soft' | 'moderate' | 'strict'>('moderate');
  const [isSaved, setIsSaved] = useState(false);

  // Unified Sber Green Style for all 3 cards (NO purple!)
  const socraticOptions = [
    {
      id: 'soft',
      title: 'Мягкий наставник',
      desc: 'Подробные наводящие фразы и мини-подсказки на каждом шаге решения.',
      tag: 'Для начинающих',
      icon: <HeartHandshake className="w-5 h-5 text-[#21A038]" />,
    },
    {
      id: 'moderate',
      title: 'Умеренная строгость',
      desc: 'Баланс вопросов и подсказок только при повторных затруднениях.',
      tag: 'Базовый режим',
      icon: <Compass className="w-5 h-5 text-[#21A038]" />,
    },
    {
      id: 'strict',
      title: 'Строгий Сократ',
      desc: 'Только встречные сократические вопросы. Готовые формулы и ответы заблокированы.',
      tag: 'Для олимпиадников',
      icon: <GraduationCap className="w-5 h-5 text-[#21A038]" />,
    },
  ];

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 sm:p-8 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] select-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-4xl mx-auto">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-gray-900 dark:text-white">
            Профиль и настройки
          </h2>
        </div>

        {isSaved && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038] text-xs font-semibold animate-in fade-in duration-200 shadow-xs border border-[#21A038]/30">
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Настройки сохранены</span>
          </div>
        )}
      </div>

      <div className="max-w-4xl mx-auto space-y-5">
        {/* Section 1: User & Sber ID — Compact circular Sber mark (NO oversized banner!) */}
        <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* User Profile Info */}
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#D1F2D9] dark:bg-[#154622] text-[#12461D] dark:text-[#8FE0A5] flex items-center justify-center font-display font-bold text-lg flex-shrink-0 border border-[#21A038]/30">
                {user.initials}
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-gray-900 dark:text-white">
                  {user.name}
                </h3>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  <span>{user.role}</span>
                  <span className="text-gray-300 dark:text-gray-600">·</span>
                  <span>ID: 84920491</span>
                </div>
              </div>
            </div>

            {/* Compact Sber ID integration */}
            <div className="flex items-center gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-gray-100 dark:border-gray-800">
              {/* Sber ID Status — Compact Circular SVG + Clean Text */}
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-white dark:bg-gray-800 p-0.5 flex items-center justify-center border border-gray-200/80 dark:border-gray-700 shadow-2xs flex-shrink-0">
                  <img
                    src="/assets/sber.svg"
                    alt="Сбер"
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-gray-900 dark:text-white">
                    <span>Сбер ID</span>
                    <SolarIcon name="shield-check-bold" className="w-3.5 h-3.5 text-[#21A038]" />
                  </div>
                  <span className="text-[11px] text-gray-400">Сквозная авторизация</span>
                </div>
              </div>

              {/* Bonus Balance */}
              <div className="pl-6 border-l border-gray-100 dark:border-gray-800">
                <div className="text-base font-bold font-display text-[#21A038]">
                  {user.sberSpasiboBonus}
                </div>
                <div className="text-[11px] text-gray-400 font-medium">
                  бонусов СберСпасибо
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <TelegramAccount sessionId={activeSessionId} onResume={onResumeTelegram} />
        </div>

        {/* Section 2: Interactive Socratic Strictness (Unified Sber Green, Checkmark top-right!) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                Степень строгости Сократа
              </h3>
              <HelpTip text="Определяет строгость тьютора: от мягких пояснений до чистого сократического метода без готовых формул." />
            </div>
            <span className="text-xs font-semibold text-[#21A038]">
              {socraticOptions.find((o) => o.id === socraticLevel)?.title}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {socraticOptions.map((opt) => {
              const isSelected = socraticLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSocraticLevel(opt.id as any)}
                  className={`relative p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#21A038] bg-[#EAF7EE]/60 dark:bg-[#183124] shadow-sm ring-2 ring-[#21A038]/30 scale-[1.01]'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#161B22] hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  {/* Checkmark placed top-right */}
                  {isSelected && (
                    <div className="absolute top-4 right-4 w-5 h-5 rounded-full bg-[#21A038] text-white flex items-center justify-center shadow-xs">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  )}

                  <div>
                    <div className="w-fit mb-3">
                      <div className="p-2 rounded-xl bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038]">
                        {opt.icon}
                      </div>
                    </div>

                    <div className="font-semibold text-sm text-gray-900 dark:text-white pr-6">
                      {opt.title}
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 leading-relaxed">
                      {opt.desc}
                    </p>
                  </div>

                  <span className="mt-4 inline-block text-[11px] font-semibold text-[#21A038]">
                    {opt.tag}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: Theme Switcher (Светлая и Тёмная темы) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
          <div className="border-b border-gray-100 dark:border-gray-800 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
              Тема оформления
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => isDarkMode && onToggleDarkMode()}
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                !isDarkMode
                  ? 'border-[#21A038] bg-[#EAF7EE] text-[#12461D] shadow-xs ring-2 ring-[#21A038]/20'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
            >
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Светлая тема</span>
            </button>

            <button
              type="button"
              onClick={() => !isDarkMode && onToggleDarkMode()}
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                isDarkMode
                  ? 'border-[#21A038] bg-[#183124] text-[#8FE0A5] shadow-xs ring-2 ring-[#21A038]/20'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
              }`}
            >
              <Moon className="w-4 h-4 text-emerald-400" />
              <span>Тёмная тема</span>
            </button>
          </div>
        </div>

        {/* Section 4: AI Model Selection */}
        <div className="p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
              Интеллект наставника
            </h3>
            <span className="text-xs text-[#21A038] font-semibold bg-[#EAF7EE] dark:bg-[#153422] px-2.5 py-0.5 rounded-full">
              Активна
            </span>
          </div>

          <div className="p-4 rounded-2xl border border-[#21A038]/40 bg-[#EAF7EE]/30 dark:bg-[#183124]/30 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="p-2.5 rounded-xl bg-[#21A038] text-white flex items-center justify-center shadow-xs">
                <SolarIcon name="cpu-bolt-bold" className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="font-bold text-sm text-gray-900 dark:text-white">
                  GigaChat Edu 3.0 Pro
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Флагманская модель Сбера с адаптивным сократическим рассуждением и поддержкой математики в KaTeX.
                </p>
              </div>
            </div>
            <div className="w-6 h-6 rounded-full bg-[#21A038] text-white flex items-center justify-center flex-shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </div>
        </div>

        {/* Bottom Actions: Logout & Save */}
        <div className="flex items-center justify-between pt-2">
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-rose-400 hover:text-rose-600 text-gray-600 dark:text-gray-400 font-semibold text-xs transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Выйти из профиля</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white font-semibold text-sm transition-all shadow-md active:scale-95 cursor-pointer ml-auto"
          >
            <Save className="w-4 h-4" />
            <span>Сохранить настройки</span>
          </button>
        </div>
      </div>
    </div>
  );
};
