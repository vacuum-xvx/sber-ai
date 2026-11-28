import React, { useState, useEffect, useRef } from 'react';
import { 
  HeartHandshake, 
  Compass, 
  Cpu,
  GraduationCap, 
  Check, 
  Sun, 
  Moon, 
  LogOut,
} from 'lucide-react';
import { UserProfile } from '../types';
import { SolarIcon } from './SolarIcon';
import { HelpTip } from './ui/HelpTip';
import { TelegramAccount, type TelegramLesson } from './TelegramAccount';

export type SocraticLevel = 'soft' | 'moderate' | 'strict';

interface ProfileViewProps {
  user: UserProfile;
  isDarkMode: boolean;
  socraticLevel: SocraticLevel;
  onChangeSocraticLevel: (level: SocraticLevel) => boolean;
  onToggleDarkMode: () => boolean;
  onLogout?: () => void;
  activeSessionId?: string;
  onResumeTelegram: (lesson: TelegramLesson) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  isDarkMode,
  socraticLevel,
  onChangeSocraticLevel,
  onToggleDarkMode,
  onLogout,
  activeSessionId,
  onResumeTelegram,
}) => {
  const [notice, setNotice] = useState<'saved' | 'error' | null>(null);
  const noticeTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);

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
  ] as const;

  const showSaveResult = (saved: boolean) => {
    window.clearTimeout(noticeTimer.current);
    setNotice(saved ? 'saved' : 'error');
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2800);
  };

  return (
    <div className="screen-scroll flex-1 overflow-y-auto min-h-0 space-y-5 sm:space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] select-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-4xl mx-auto">
        <div>
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-gray-900 dark:text-white">
            Профиль и настройки
          </h2>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-5">
        {/* Section 1: User & Sber ID — Compact circular Sber mark (NO oversized banner!) */}
        <div className="p-4 sm:p-7 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 xl:gap-6">
            {/* User Profile Info */}
            <div className="flex min-w-0 items-center gap-3">
              <div className="size-11 rounded-2xl bg-[#D1F2D9] dark:bg-[#154622] text-[#12461D] dark:text-[#8FE0A5] flex items-center justify-center font-display font-bold text-lg flex-shrink-0 border border-[#21A038]/30">
                {user.initials}
              </div>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <h3 className="font-display font-bold text-lg text-gray-900 dark:text-white">
                  {user.name}
                </h3>
                <div className="flex items-center flex-wrap gap-2 mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  <span>{user.role}</span>
                  <span className="text-gray-300 dark:text-gray-600">·</span>
                  <span>ID: 84920491</span>
                </div>
              </div>
            </div>

            {/* Compact Sber ID integration */}
            <div className="grid items-center gap-3 min-[480px]:grid-cols-2 sm:max-w-lg xl:max-w-none xl:gap-5 pt-4 xl:pt-0 border-t xl:border-t-0 border-gray-100 dark:border-gray-800">
              {/* Sber ID Status — Compact Circular SVG + Clean Text */}
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-full bg-white dark:bg-gray-800 p-0.5 flex items-center justify-center border border-gray-200/80 dark:border-gray-700 shadow-2xs flex-shrink-0">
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
                  <span className="text-xs text-gray-500 dark:text-gray-400">Сквозная авторизация</span>
                </div>
              </div>

              {/* Bonus Balance */}
              <div className="flex items-center gap-3 min-[480px]:border-l min-[480px]:border-gray-100 min-[480px]:pl-3 dark:min-[480px]:border-gray-800">
                <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[#EAF7EE] text-[#147C2B] dark:bg-[#183124] dark:text-[#8FE0A5]">
                  <SolarIcon name="cup-first-bold" className="size-5" />
                </span>
                <div>
                  <div className="font-display text-base font-bold tabular-nums text-[#147C2B] dark:text-[#8FE0A5]">
                    {user.sberSpasiboBonus}
                  </div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">бонусов СберСпасибо</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <TelegramAccount sessionId={activeSessionId} onResume={onResumeTelegram} />
        </div>

        {/* Section 2: Interactive Socratic Strictness (Unified Sber Green, Checkmark top-right!) */}
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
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
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (!isSelected) showSaveResult(onChangeSocraticLevel(opt.id));
                  }}
                  className={`relative p-5 rounded-2xl border text-left cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'border-[#21A038] bg-[#EAF7EE]/60 dark:bg-[#183124] shadow-sm ring-2 ring-[#21A038]/30'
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
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
          <div className="border-b border-gray-100 dark:border-gray-800 pb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
              Тема оформления
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              aria-pressed={!isDarkMode}
              onClick={() => isDarkMode && showSaveResult(onToggleDarkMode())}
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2.5 cursor-pointer ${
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
              aria-pressed={isDarkMode}
              onClick={() => !isDarkMode && showSaveResult(onToggleDarkMode())}
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2.5 cursor-pointer ${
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
        <div className="p-4 sm:p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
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
              <div className="shrink-0 p-2.5 rounded-xl bg-[#21A038] text-white flex items-center justify-center shadow-xs">
                <Cpu className="size-5 text-white" aria-hidden="true" />
              </div>
              <div>
                <div className="font-bold text-sm text-gray-900 dark:text-white">
                  GigaChat Edu 3.0 Pro
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Разбор задач с наводящими вопросами.
                </p>
              </div>
            </div>
            <div className="w-6 h-6 rounded-full bg-[#21A038] text-white flex items-center justify-center flex-shrink-0">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          </div>
        </div>

        {onLogout && (
          <div className="flex justify-end border-t border-gray-200/70 pt-4 dark:border-gray-800">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 hover:border-rose-300 hover:text-rose-700 sm:w-auto dark:border-gray-700 dark:bg-[#161B22] dark:text-gray-300 dark:hover:text-rose-300"
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              Выйти из профиля
            </button>
          </div>
        )}
      </div>

      <div role="status" aria-atomic="true" className="pointer-events-none fixed inset-x-4 top-[calc(4rem+env(safe-area-inset-top))] z-40 flex justify-center sm:top-[calc(4.5rem+env(safe-area-inset-top))] md:inset-x-auto md:top-auto md:right-6 md:bottom-6">
        {notice && (
          <div className="flex items-center gap-2.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-800 shadow-lg shadow-black/10">
            {notice === 'saved' && (
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#EAF7EE] text-[#147C2B]">
                <Check className="size-4" aria-hidden="true" />
              </span>
            )}
            {notice === 'saved' ? 'Настройки сохранены' : 'Не удалось сохранить настройки'}
          </div>
        )}
      </div>
    </div>
  );
};
