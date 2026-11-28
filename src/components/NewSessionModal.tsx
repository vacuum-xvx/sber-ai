import React, { useState, useMemo, useEffect, useRef } from 'react';
import { X, Code2, Check, Search, ArrowRight } from 'lucide-react';
import { TabType } from '../types';
import { demoTasks } from '../mockData';
import { SolarIcon } from './SolarIcon';

export interface StartSessionOptions {
  seed?: number;
  topicId?: string;
  topicNote?: string;
}

interface NewSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartSession: (tab: TabType, options?: StartSessionOptions) => void;
}

const allKnowledgeTopics = [
  { title: 'Бинарный поиск (Binary Search)', discipline: 'cs' },
  { title: 'Быстрая сортировка (QuickSort)', discipline: 'cs' },
  { title: 'Сортировка слиянием (MergeSort)', discipline: 'cs' },
  { title: 'Связные списки и указатели', discipline: 'cs' },
  { title: 'Двоичные деревья поиска (BST)', discipline: 'cs' },
  { title: 'Дерево отрезков (Segment Tree)', discipline: 'cs' },
  { title: 'Обход графа в глубину (DFS)', discipline: 'cs' },
  { title: 'Поиск кратчайшего пути (Дейкстра)', discipline: 'cs' },
  { title: 'Динамическое программирование', discipline: 'cs' },
  { title: 'Предел функции и правило Лопиталя', discipline: 'math' },
  { title: 'Геометрический смысл производной', discipline: 'math' },
  { title: 'Интегрирование по частям', discipline: 'math' },
  { title: 'Теорема Виета и квадратные уравнения', discipline: 'math' },
  { title: 'Матрицы и метод Гаусса', discipline: 'math' },
  { title: 'Второй закон Ньютона (F = m · a)', discipline: 'physics' },
  { title: 'Закон сохранения импульса', discipline: 'physics' },
  { title: 'Закон всемирного тяготения', discipline: 'physics' },
  { title: 'Сила упругости и закон Гука', discipline: 'physics' },
  { title: 'Колебательный контур и маятник', discipline: 'physics' },
];

export const NewSessionModal: React.FC<NewSessionModalProps> = ({
  isOpen,
  onClose,
  onStartSession,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      dialog.showModal();
      dialog.querySelector('button')?.focus();
    } else {
      dialog.close();
    }
  }, [isOpen]);

  const [selectedDiscipline, setSelectedDiscipline] = useState<'cs' | 'math' | 'physics'>('cs');
  const [topic, setTopic] = useState('');
  const [seedInput, setSeedInput] = useState('');
  const [tutorStyle, setTutorStyle] = useState<'socratic' | 'theory'>('socratic');

  // Dynamic suggestions: ONLY when user enters text!
  const suggestions = useMemo(() => {
    const query = topic.trim().toLowerCase();
    if (!query) return [];
    return allKnowledgeTopics
      .filter(
        (item) =>
          item.discipline === selectedDiscipline &&
          item.title.toLowerCase().includes(query)
      )
      .slice(0, 4);
  }, [topic, selectedDiscipline]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const seed = Number(seedInput);
    onStartSession('session', {
      seed: seedInput.trim() && Number.isSafeInteger(seed) ? seed : undefined,
    });
    setSeedInput('');
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="new-session-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="new-session-dialog m-auto w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl bg-white text-inherit shadow-2xl backdrop:bg-black/60 dark:bg-[#161B22] sm:rounded-3xl"
    >
      {/* Spacious Modal Container (max-w-2xl, generous padding) */}
      <div className="relative p-4 sm:p-8">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="absolute top-3 right-3 grid size-11 place-items-center sm:top-5 sm:right-5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
          title="Закрыть"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5 pr-10">
          <div className="w-10 h-10 shrink-0 rounded-2xl bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] flex items-center justify-center shadow-xs">
            <SolarIcon name="pen-new-square-bold" className="w-5 h-5" />
          </div>
          <div>
            <h3 id="new-session-title" className="font-display font-bold text-lg sm:text-xl text-gray-900 dark:text-white">
              Новое занятие с ИИ-тьютором
            </h3>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
              Демонстрационные задания
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {demoTasks.map((task) => (
                <button key={task.id} type="button"
                  className="min-h-11 rounded-xl border border-gray-200 px-3 py-2 text-left text-sm font-medium hover:border-[#21A038] dark:border-gray-700"
                  onClick={() => {
                    onStartSession('session', { topicId: task.id });
                    onClose();
                  }}>
                  {task.title}
                </button>
              ))}
            </div>
          </fieldset>
          {/* Discipline Selection */}
          <div>
            <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-2">
              Предмет
            </label>
            <div className="grid grid-cols-1 min-[400px]:grid-cols-3 gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedDiscipline('cs');
                  setTopic('');
                }}
                className={`min-h-11 py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  selectedDiscipline === 'cs'
                    ? 'bg-[#EAF7EE] dark:bg-[#183124] border-[#21A038] text-[#21A038] ring-2 ring-[#21A038]/20 shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <Code2 className="w-4 h-4 text-[#21A038]" />
                <span>Информатика</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedDiscipline('math');
                  setTopic('');
                }}
                className={`min-h-11 py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  selectedDiscipline === 'math'
                    ? 'bg-[#EAF7EE] dark:bg-[#183124] border-[#21A038] text-[#21A038] ring-2 ring-[#21A038]/20 shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <span className="font-mono text-base font-bold text-[#21A038]">Σ</span>
                <span>Математика</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedDiscipline('physics');
                  setTopic('');
                }}
                className={`min-h-11 py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  selectedDiscipline === 'physics'
                    ? 'bg-[#EAF7EE] dark:bg-[#183124] border-[#21A038] text-[#21A038] ring-2 ring-[#21A038]/20 shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <SolarIcon name="atom-bold" className="w-4 h-4 text-[#21A038]" />
                <span>Физика</span>
              </button>
            </div>
          </div>

          {/* Topic Input with Dynamic Autocomplete Suggestions (NO static clutter!) */}
          <div className="relative">
            <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-2">
              Тема или условие задачи
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Начни вводить тему (например: бинарный, ньютон, предел)..."
                className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl pl-10 pr-4 py-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
              />
            </div>

            {/* Dynamic Suggestions List: Shows ONLY when typing! */}
            {suggestions.length > 0 && (
              <div className="mt-2 p-1.5 rounded-xl bg-white dark:bg-[#1A202A] border border-gray-200 dark:border-gray-700 shadow-lg space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 py-1 block">
                  Подходящие темы:
                </span>
                {suggestions.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTopic(item.title)}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#EAF7EE] dark:hover:bg-[#153422] text-xs text-gray-800 dark:text-gray-200 hover:text-[#12461D] dark:hover:text-[#8FE0A5] transition-colors flex items-center justify-between cursor-pointer group"
                  >
                    <span>{item.title}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-[#21A038] transition-opacity" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tutor Style Selection — Spacious Cards with Top-Right Checkmark */}
          <div>
            <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wider mb-2">
              Стиль работы тьютора
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => setTutorStyle('socratic')}
                className={`relative p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  tutorStyle === 'socratic'
                    ? 'bg-[#EAF7EE]/60 dark:bg-[#183124] border-[#21A038] ring-2 ring-[#21A038]/25 shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#161B22] hover:border-gray-300'
                }`}
              >
                {tutorStyle === 'socratic' && (
                  <div className="absolute top-3.5 right-3.5 w-5 h-5 rounded-full bg-[#21A038] text-white flex items-center justify-center shadow-xs">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
                <div>
                  <div className="p-2 rounded-xl bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038] w-fit mb-2.5">
                    <SolarIcon name="compass-bold" className="w-4 h-4" />
                  </div>
                  <div className="font-semibold text-xs text-gray-900 dark:text-white pr-6">
                    Сократический диалог
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-snug">
                    Тьютор задает наводящие вопросы и помогает дойти до мысли самому
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTutorStyle('theory')}
                className={`relative p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  tutorStyle === 'theory'
                    ? 'bg-[#EAF7EE]/60 dark:bg-[#183124] border-[#21A038] ring-2 ring-[#21A038]/25 shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-[#161B22] hover:border-gray-300'
                }`}
              >
                {tutorStyle === 'theory' && (
                  <div className="absolute top-3.5 right-3.5 w-5 h-5 rounded-full bg-[#21A038] text-white flex items-center justify-center shadow-xs">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
                <div>
                  <div className="p-2 rounded-xl bg-[#EAF7EE] dark:bg-[#153422] text-[#21A038] w-fit mb-2.5">
                    <SolarIcon name="book-bookmark-bold" className="w-4 h-4" />
                  </div>
                  <div className="font-semibold text-xs text-gray-900 dark:text-white pr-6">
                    Разбор теории с нуля
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-snug">
                    Подробные визуальные карточки, формулы и базовые примеры
                  </p>
                </div>
              </button>
            </div>
          </div>

          <label className="block text-xs text-gray-700 dark:text-gray-300">
            Seed для бинарного поиска (необязательно)
            <input
              type="number"
              step="1"
              value={seedInput}
              onChange={(event) => setSeedInput(event.target.value)}
              className="mt-1 block w-full rounded-xl border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-700"
            />
          </label>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white font-semibold text-sm transition-all shadow-md active:scale-[0.99] cursor-pointer"
            >
              Начать занятие
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};
