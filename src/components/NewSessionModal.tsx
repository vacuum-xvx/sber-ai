import React, { useState } from 'react';
import { X, Sparkles, Code2, Atom, Dices } from 'lucide-react';
import { TabType } from '../types';

export interface StartSessionOptions {
  seed?: number;
  topicNote?: string;
}

interface NewSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartSession: (tab: TabType, options?: StartSessionOptions) => void;
}

export const NewSessionModal: React.FC<NewSessionModalProps> = ({
  isOpen,
  onClose,
  onStartSession,
}) => {
  const [selectedDiscipline, setSelectedDiscipline] = useState<'cs' | 'math' | 'physics'>('cs');
  const [topic, setTopic] = useState('');
  const [seedInput, setSeedInput] = useState('');
  const [tutorStyle, setTutorStyle] = useState<'socratic' | 'guided'>('socratic');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedSeed = seedInput.trim();
    const parsedSeed =
      trimmedSeed !== '' && Number.isInteger(Number(trimmedSeed))
        ? Number(trimmedSeed)
        : undefined;

    onStartSession('session', {
      seed: parsedSeed,
    });
    setSeedInput('');
    onClose();
  };

  const quickTopics = [
    'Бинарный поиск',
    'Два указателя',
    'Динамика тела',
    'Предел функции',
    'Дерево отрезков',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] rounded-3xl w-full max-w-lg p-6 shadow-2xl relative">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038] flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-gray-900 dark:text-white">
              Новое занятие с ИИ-тьютором
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Запуск новой задачи из сервера сессий Сбер.Тьютора
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Discipline Selection */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Предмет
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setSelectedDiscipline('cs')}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedDiscipline === 'cs'
                    ? 'bg-[#EAF7EE] dark:bg-[#183124] border-[#21A038] text-[#21A038]'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Информатика</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedDiscipline('math')}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedDiscipline === 'math'
                    ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 text-purple-600'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <span className="font-mono text-sm">Σ</span>
                <span>Математика</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedDiscipline('physics')}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  selectedDiscipline === 'physics'
                    ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-600'
                    : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800'
                }`}
              >
                <Atom className="w-3.5 h-3.5" />
                <span>Физика</span>
              </button>
            </div>
          </div>

          {/* Topic Input */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Тема занятия
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Активный модуль Sprint 1: Бинарный поиск..."
              className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2.5 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
            />

            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickTopics.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setTopic(item)}
                  className="text-[11px] px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 hover:bg-[#EAF7EE] hover:text-[#21A038] text-gray-600 dark:text-gray-400 transition-colors cursor-pointer"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Deterministic Seed Input */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              <Dices className="w-3.5 h-3.5 text-[#21A038]" />
              <span>Seed генерации задачи (необязательно)</span>
            </label>
            <input
              type="number"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              placeholder="Оставьте пустым для случайного массива или укажите число (напр. 42)"
              className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-xs font-mono text-gray-900 dark:text-white placeholder:font-sans placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
            />
          </div>

          {/* Tutor Style Selection */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5">
              Режим сопровождения
            </label>
            <div className="grid grid-cols-1 gap-2 text-xs">
              <label
                className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                  tutorStyle === 'socratic'
                    ? 'bg-[#EAF7EE] dark:bg-[#183124] border-[#21A038]'
                    : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="tutorStyle"
                    checked={tutorStyle === 'socratic'}
                    onChange={() => setTutorStyle('socratic')}
                    className="accent-[#21A038]"
                  />
                  <div>
                    <span className="font-semibold block text-gray-900 dark:text-white">
                      Сократовский диалог Hint Ladder H0–H5 (Рекомендуется)
                    </span>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      Тьютор ведёт наводящими вопросами без выдачи готового ответа и кода
                    </span>
                  </div>
                </div>
              </label>

              <label
                className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                  tutorStyle === 'guided'
                    ? 'bg-[#EAF7EE] dark:bg-[#183124] border-[#21A038]'
                    : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="tutorStyle"
                    checked={tutorStyle === 'guided'}
                    onChange={() => setTutorStyle('guided')}
                    className="accent-[#21A038]"
                  />
                  <div>
                    <span className="font-semibold block text-gray-900 dark:text-white">
                      Пошаговая диагностика понятий
                    </span>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      Последовательная проверка гипотез на интерактивной песочнице массива
                    </span>
                  </div>
                </div>
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white font-semibold text-sm transition-all shadow-md active:scale-98 cursor-pointer mt-2"
          >
            Создать новую сессию
          </button>
        </form>
      </div>
    </div>
  );
};
