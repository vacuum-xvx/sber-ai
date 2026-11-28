import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { TabType } from '../types';
import { SolarIcon } from './SolarIcon';
import { HelpTip } from './ui/HelpTip';

interface DisciplineViewProps {
  discipline: 'math' | 'physics' | 'cs';
  onSelectTab: (tab: TabType) => void;
}

export const DisciplineView: React.FC<DisciplineViewProps> = ({ discipline, onSelectTab }) => {
  // Newton's second law interactive simulation state
  const [mass, setMass] = useState(5); // kg
  const [force, setForce] = useState(25); // N
  const acceleration = (force / mass).toFixed(2); // m/s^2

  const titles = {
    math: {
      name: 'Математика',
      code: 'Σ',
      subtitle: 'Математический анализ, линейная алгебра и теория вероятностей',
      color: 'purple',
    },
    physics: {
      name: 'Физика',
      code: '⚛',
      subtitle: 'Классическая механика, термодинамика и электродинамика',
      color: 'blue',
    },
    cs: {
      name: 'Информатика',
      code: '</>',
      subtitle: 'Алгоритмы, структуры данных, асимптотика и системный дизайн',
      color: 'emerald',
    },
  };

  const current = titles[discipline];

  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014]">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] flex items-center justify-center font-display font-bold text-lg">
          {current.code}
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

      {/* Interactive Simulator Section for Physics (Clean Math Typography, No raw LaTeX) */}
      {discipline === 'physics' && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <SolarIcon name="tuning-4-bold" className="w-4 h-4 text-blue-500" />
              <h3 className="font-semibold text-sm text-gray-900 dark:text-white">
                Интерактивный симулятор: Второй закон Ньютона (F = m · a)
              </h3>
              <HelpTip text="Ускорение прямо пропорционально равнодействующей силе и обратно пропорционально массе тела." />
            </div>
            <span className="text-xs text-[#21A038] font-semibold bg-[#EAF7EE] dark:bg-[#153422] px-2.5 py-1 rounded-full">
              Интерактивная физика
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* Sliders */}
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <span className="flex items-center gap-1">
                    <span>Сила тяги (F):</span>
                    <HelpTip text="Сила, приложенная к телу, измеряется в Ньютонах (Н)." />
                  </span>
                  <span className="font-mono text-blue-600 font-bold">{force} Н</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="100"
                  value={force}
                  onChange={(e) => setForce(Number(e.target.value))}
                  className="w-full accent-[#21A038] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <span className="flex items-center gap-1">
                    <span>Масса объекта (m):</span>
                    <HelpTip text="Мера инертности тела, измеряется в килограммах (кг)." />
                  </span>
                  <span className="font-mono text-purple-600 font-bold">{mass} кг</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={mass}
                  onChange={(e) => setMass(Number(e.target.value))}
                  className="w-full accent-[#21A038] cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 text-xs text-gray-600 dark:text-gray-300 leading-relaxed border border-gray-100 dark:border-gray-800">
                <strong>Вывод:</strong> При увеличении силы ускорение возрастает прямо пропорционально, а при увеличении массы — уменьшается обратно пропорционально.
              </div>
            </div>

            {/* Visualizer Box */}
            <div className="p-5 rounded-2xl bg-[#F8FAF9] dark:bg-[#0C1014] border border-gray-200 dark:border-gray-800 flex flex-col items-center justify-center text-center">
              <span className="text-xs text-gray-400 font-mono mb-1">
                Расчетное ускорение объекта
              </span>
              <div className="text-4xl font-display font-bold text-[#21A038] mb-2 font-mono">
                {acceleration} м/с²
              </div>
              <div className="w-full h-8 bg-gray-200 dark:bg-gray-800 rounded-lg relative overflow-hidden flex items-center px-2">
                {/* Moving Cart */}
                <div
                  className="w-8 h-6 rounded-md bg-[#21A038] flex items-center justify-center text-[10px] text-white font-bold transition-all duration-300 shadow-xs"
                  style={{
                    marginLeft: `${Math.min(Number(acceleration) * 6, 85)}%`,
                  }}
                >
                  m
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Featured Topics in this discipline */}
      <div className="space-y-3">
        <h3 className="font-display font-bold text-base text-gray-900 dark:text-white">
          Разделы курса
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            onClick={() => onSelectTab('session')}
            className="p-5 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] hover:border-[#21A038] transition-all cursor-pointer shadow-xs hover:shadow-md flex items-start justify-between"
          >
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#21A038] uppercase tracking-wider">
                Актуальная тема
              </span>
              <h4 className="font-semibold text-base text-gray-900 dark:text-white">
                {discipline === 'cs'
                  ? 'Бинарный поиск и деление пополам'
                  : discipline === 'physics'
                  ? 'Второй закон Ньютона и силы'
                  : 'Предел функции и неопределенности'}
              </h4>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Интерактивное занятие с разбором примеров и сократическим диалогом.
              </p>
            </div>
            <button className="p-2.5 rounded-xl bg-[#21A038] text-white hover:bg-[#1b852e] transition-colors flex-shrink-0">
              <Play className="w-4 h-4 fill-white" />
            </button>
          </div>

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
