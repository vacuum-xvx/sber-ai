import React from 'react';
import { Play } from 'lucide-react';
import { TabType } from '../types';
import { SolarIcon } from './SolarIcon';
import { PersonalLearning } from './PersonalLearning';

interface DisciplineViewProps {
  discipline: 'math' | 'physics' | 'cs';
  onSelectTask: (taskId: string) => void;
  onSelectTab: (tab: TabType) => void;
}

export const DisciplineView: React.FC<DisciplineViewProps> = ({ discipline, onSelectTab, onSelectTask }) => {
  const titles = {
    math: {
      taskId: 'task-limit',
      topic: 'Предел функции и неопределенности',
      name: 'Математика',
      icon: <span className="font-mono text-base font-bold text-[#21A038]">Σ</span>,
      subtitle: 'Математический анализ, линейная алгебра и теория вероятностей',
    },
    physics: {
      taskId: 'task-newton-second',
      topic: 'Второй закон Ньютона и силы',
      name: 'Физика',
      icon: <SolarIcon name="atom-bold" className="w-5 h-5 text-[#21A038]" />,
      subtitle: 'Классическая механика, термодинамика и электродинамика',
    },
    cs: {
      taskId: 'task-binary-search',
      topic: 'Бинарный поиск и деление пополам',
      name: 'Информатика',
      icon: <SolarIcon name="code-circle-bold" className="w-5 h-5 text-[#21A038]" />,
      subtitle: 'Алгоритмы, структуры данных, асимптотика и системный дизайн',
    },
  };

  const current = titles[discipline];

  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014]">
      {/* Header — clean Sber green icon badge */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[#EAF7EE] dark:bg-[#183124] flex items-center justify-center">
          {current.icon}
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-bold text-gray-900 dark:text-white">
            {current.name}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400">
            {current.subtitle}
          </p>
        </div>
      </div>

      <PersonalLearning key={discipline} subject={discipline} />

      {/* Featured Topics in this discipline */}
      <div className="space-y-3">
        <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
          Разделы курса
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onSelectTask(current.taskId)}
            className="p-5 text-left rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all cursor-pointer shadow-xs hover:shadow-md flex items-start justify-between"
          >
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#21A038] uppercase tracking-wider">
                Актуальная тема
              </span>
              <h4 className="font-semibold text-base text-gray-900 dark:text-white">
                {current.topic}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Интерактивное занятие с разбором примеров и сократическим диалогом.
              </p>
            </div>
            <span aria-hidden="true" className="p-2.5 rounded-xl bg-[#21A038] text-white hover:bg-[#1b852e] transition-colors flex-shrink-0">
              <Play className="w-4 h-4 fill-white" />
            </span>
          </button>

          <div
            onClick={() => onSelectTab('library')}
            className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all cursor-pointer shadow-xs hover:shadow-md flex items-start justify-between"
          >
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Каталог
              </span>
              <h4 className="font-semibold text-base text-gray-900 dark:text-white">
                Все задачи раздела ({discipline === 'cs' ? '10 тем' : '8 тем'})
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Задачи олимпиадного и базового уровней с тестированием решений.
              </p>
            </div>
            <button className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-[#21A038] hover:text-white transition-colors flex-shrink-0">
              <Play className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
