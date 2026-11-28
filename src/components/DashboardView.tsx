import React from 'react';
import { 
  Play, 
  Flame, 
  Clock, 
  Target, 
  Award, 
  Sparkles, 
  ArrowRight, 
  TrendingUp, 
  BookOpen, 
  CheckCircle2, 
  Calendar,
  Code2,
  Atom,
  ChevronRight
} from 'lucide-react';
import { TabType, UserProfile } from '../types';

interface DashboardViewProps {
  user: UserProfile;
  onSelectTab: (tab: TabType) => void;
  onOpenNewSession: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  onSelectTab,
  onOpenNewSession,
}) => {
  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014]">
      {/* Welcome Hero Banner with Beautiful Sber Background */}
      <div 
        className="relative overflow-hidden rounded-3xl text-white p-6 sm:p-8 shadow-xl border border-white/10"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(12, 16, 20, 0.88) 0%, rgba(12, 16, 20, 0.72) 55%, rgba(21, 160, 56, 0.28) 100%), url('/assets/flow-mesh-005.jpg')`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="relative z-10 max-w-2xl">
          {/* Badge without emojis */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/40 backdrop-blur-md text-xs font-semibold text-emerald-300 mb-4 border border-emerald-500/30">
            <Sparkles className="w-3.5 h-3.5 text-[#21A038]" />
            <span>Умный тьютор на базе GigaChat Edu</span>
          </div>

          {/* Heading without emojis */}
          <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight mb-2">
            Привет, {user.name}!
          </h2>

          {/* Subtitle */}
          <p className="text-gray-200 text-sm leading-relaxed mb-6">
            Ты завершил 4 шага на этой неделе. Рекомендуем продолжить разбор алгоритма <strong className="text-white font-semibold">«Бинарный поиск»</strong> — осталось всего 3 шага до закрепления темы!
          </p>

          {/* Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onSelectTab('session')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white font-medium text-sm transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Продолжить «Бинарный поиск»</span>
            </button>

            <button
              onClick={onOpenNewSession}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm transition-all backdrop-blur-sm cursor-pointer border border-white/15"
            >
              <span>Выбрать другую тему</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid (clean SVG icons instead of emojis) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Streak */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
            <span>Учебный стрик</span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-500">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-gray-900 dark:text-white">
            {user.streakDays} дней
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            <span>Личный рекорд</span>
          </div>
        </div>

        {/* Solved Tasks */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
            <span>Решено задач</span>
            <div className="p-2 rounded-xl bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038]">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-gray-900 dark:text-white">
            42 задачи
          </div>
          <div className="mt-1 text-xs text-gray-400">
            8 за эту неделю
          </div>
        </div>

        {/* Study Time */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
            <span>Время с тьютором</span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-500">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-gray-900 dark:text-white">
            18.5 ч
          </div>
          <div className="mt-1 text-xs text-gray-400">
            В ноябре 2026
          </div>
        </div>

        {/* SberSpasibo Bonuses */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs">
          <div className="flex items-center justify-between text-gray-500 text-xs font-medium">
            <span>СберСпасибо</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#21A038]">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-display text-gray-900 dark:text-white flex items-center gap-1.5">
            <span>{user.sberSpasiboBonus}</span>
            <span className="text-xs text-[#21A038] font-semibold">бонусов</span>
          </div>
          <div className="mt-1 text-xs text-gray-400">
            Кэшбэк за успехи в учебе
          </div>
        </div>
      </div>

      {/* Main Grid: Recommended by AI + Discipline Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Recommendations */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#21A038]" />
              <span>Рекомендации от GigaChat Тьютора</span>
            </h3>
            <button
              onClick={() => onSelectTab('library')}
              className="text-xs text-[#21A038] hover:underline font-medium cursor-pointer"
            >
              Смотреть все задачи
            </button>
          </div>

          <div className="space-y-3">
            {/* Recommendation 1 */}
            <div
              onClick={() => onSelectTab('session')}
              className="p-4 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all shadow-2xs hover:shadow-sm cursor-pointer flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#EAF7EE] text-[#21A038]">
                    Информатика
                  </span>
                  <span className="text-xs text-gray-400 font-medium">15 мин</span>
                </div>
                <h4 className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                  Бинарный поиск по ответу
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Ты отлично усвоил классический поиск. Давай перейдем к монотонным предикатам и задачам оптимизации.
                </p>
              </div>
              <button className="p-2 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-[#21A038] hover:text-white transition-colors flex-shrink-0">
                <Play className="w-4 h-4" />
              </button>
            </div>

            {/* Recommendation 2 with Secondary Light Beam Art Background */}
            <div
              onClick={() => onSelectTab('discipline_physics')}
              className="relative overflow-hidden p-4 rounded-2xl border border-blue-500/20 hover:border-blue-500 transition-all shadow-2xs hover:shadow-sm cursor-pointer flex items-start justify-between gap-4 text-white"
              style={{
                backgroundImage: `linear-gradient(135deg, rgba(16, 24, 40, 0.92) 0%, rgba(12, 16, 20, 0.82) 100%), url('/assets/light-beam-005.jpg')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <div className="space-y-1 relative z-10">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 border border-blue-400/30">
                    Физика
                  </span>
                  <span className="text-xs text-gray-300 font-medium">20 мин</span>
                </div>
                <h4 className="font-semibold text-sm text-white">
                  Сила упругости и закон Гука
                </h4>
                <p className="text-xs text-gray-300">
                  Интерактивный симулятор деформации пружины и нахождение коэффициента жесткости k.
                </p>
              </div>
              <button className="p-2 rounded-xl bg-white/10 text-white hover:bg-blue-500 transition-colors flex-shrink-0 relative z-10">
                <Play className="w-4 h-4" />
              </button>
            </div>

            {/* Recommendation 3 */}
            <div
              onClick={() => onSelectTab('discipline_math')}
              className="p-4 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all shadow-2xs hover:shadow-sm cursor-pointer flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/50 text-purple-600">
                    Математика
                  </span>
                  <span className="text-xs text-gray-400 font-medium">25 мин</span>
                </div>
                <h4 className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                  Геометрический смысл производной
                </h4>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Угловой коэффициент касательной и мгновенная скорость изменения величин.
                </p>
              </div>
              <button className="p-2 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-[#21A038] hover:text-white transition-colors flex-shrink-0">
                <Play className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Disciplines Progress Overview with Gradient Accent */}
        <div className="space-y-4">
          <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
            Прогресс по предметам
          </h3>

          <div 
            className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4 relative overflow-hidden"
          >
            {/* CS */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  Информатика
                </span>
                <span className="text-[#21A038] font-bold">92%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                <div className="h-full bg-[#21A038] rounded-full" style={{ width: '92%' }} />
              </div>
              <span className="text-[11px] text-gray-400 mt-1 block">18 из 20 тем освоено</span>
            </div>

            {/* Math */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  Математика
                </span>
                <span className="text-purple-600 font-bold">78%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                <div className="h-full bg-purple-500 rounded-full" style={{ width: '78%' }} />
              </div>
              <span className="text-[11px] text-gray-400 mt-1 block">14 из 18 тем освоено</span>
            </div>

            {/* Physics */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  Физика
                </span>
                <span className="text-blue-600 font-bold">65%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '65%' }} />
              </div>
              <span className="text-[11px] text-gray-400 mt-1 block">10 из 16 тем освоено</span>
            </div>

            <button
              onClick={() => onSelectTab('progress')}
              className="w-full mt-2 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#21A038] text-xs font-medium text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
            >
              Подробная аналитика навыков
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
