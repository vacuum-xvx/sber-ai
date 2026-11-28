import React, { useState } from 'react';
import { Play, CheckCircle2, ChevronRight, Layers, BookOpen } from 'lucide-react';
import { TabType } from '../types';
import { SolarIcon } from './SolarIcon';
import { FileDropZone } from './FileDropZone';

interface DisciplineViewProps {
  discipline: 'math' | 'physics' | 'cs';
  onSelectTab: (tab: TabType) => void;
}

export const DisciplineView: React.FC<DisciplineViewProps> = ({ discipline, onSelectTab }) => {
  const [uploadedPlan, setUploadedPlan] = useState<{ name: string; topics: string[] } | null>(null);
  const [activePlanTopicIdx, setActivePlanTopicIdx] = useState(0);

  const defaultTopics = {
    cs: [
      { id: 't1', title: 'Бинарный поиск и монотонные предикаты', time: '15 мин', status: 'active' },
      { id: 't2', title: 'Быстрая сортировка Хоара (QuickSort)', time: '30 мин', status: 'next' },
      { id: 't3', title: 'Связные списки и управление указателями', time: '25 мин', status: 'locked' },
      { id: 't4', title: 'Дерево отрезков и алгоритмы на графах', time: '40 мин', status: 'locked' },
    ],
    math: [
      { id: 'm1', title: 'Предел функции и раскрытие неопределенностей', time: '35 мин', status: 'active' },
      { id: 'm2', title: 'Геометрический смысл производной и касательная', time: '25 мин', status: 'next' },
      { id: 'm3', title: 'Интегрирование по частям в высшей математике', time: '40 мин', status: 'locked' },
    ],
    physics: [
      { id: 'p1', title: 'Второй закон Ньютона и равнодействующая сил', time: '20 мин', status: 'active' },
      { id: 'p2', title: 'Закон сохранения импульса и упругий удар', time: '30 мин', status: 'next' },
      { id: 'p3', title: 'Сила упругости и закон Гука', time: '25 мин', status: 'locked' },
    ],
  };

  const handleFileUpload = (file: { name: string; size: string; type: 'plan' | 'notes' }) => {
    // Generate an interactive study plan stack from the uploaded syllabus
    setUploadedPlan({
      name: file.name,
      topics: [
        'Модуль 1: Основные определения и постулаты из файла',
        'Модуль 2: Теоремы и формулы доказательства',
        'Модуль 3: Типовые практические задачи',
        'Модуль 4: Олимпиадный разбор сложных случаев',
        'Модуль 5: Итоговый сократический опрос ИФИ',
      ],
    });
  };

  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] select-none">
      {/* 
        NO duplicate title header! The top Header bar already shows the discipline badge & name.
        Directly display the File Drop Zone & Learning Plan Stack!
      */}

      {/* Interactive File Drop Section (Загрузка сторонних файлов и учебного плана) */}
      <div className="space-y-2">
        <FileDropZone
          onFileUploaded={handleFileUpload}
          title="Загрузи свой учебный план или конспект лекций"
          subtitle="ИИ автоматически разобьет файл на последовательную стопку чатов и заменит объяснения твоим конспектом"
        />
      </div>

      {/* If a custom study plan was uploaded, show the Interactive Study Plan Stack (Стопка чатов) */}
      {uploadedPlan ? (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#161B22] border border-[#21A038]/40 shadow-xs space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#21A038]" />
              <h3 className="font-bold text-sm text-gray-900 dark:text-white">
                Стопка тем из файла: {uploadedPlan.name}
              </h3>
            </div>
            <span className="text-xs text-[#21A038] font-bold bg-[#EAF7EE] dark:bg-[#153422] px-2.5 py-1 rounded-full">
              Пошаговый план
            </span>
          </div>

          <div className="space-y-2.5">
            {uploadedPlan.topics.map((t, idx) => {
              const isCurrent = idx === activePlanTopicIdx;
              const isDone = idx < activePlanTopicIdx;

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setActivePlanTopicIdx(idx);
                    onSelectTab('session');
                  }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    isCurrent
                      ? 'border-[#21A038] bg-[#EAF7EE]/60 dark:bg-[#183124] shadow-sm ring-2 ring-[#21A038]/25 scale-[1.01]'
                      : isDone
                      ? 'border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/40 text-gray-400'
                      : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#161B22] hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-bold">
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-[#21A038]" />
                      ) : (
                        <span className={isCurrent ? 'text-[#21A038]' : 'text-gray-400'}>
                          0{idx + 1}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-gray-100 block">
                        {t}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-bold text-[#21A038] uppercase">
                          Активный чат · Нажми для перехода →
                        </span>
                      )}
                    </div>
                  </div>

                  <button className="p-2 rounded-xl bg-white dark:bg-gray-800 shadow-2xs text-[#21A038] hover:bg-[#21A038] hover:text-white transition-colors">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Featured Topics Section */}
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
