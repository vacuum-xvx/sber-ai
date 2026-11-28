import React, { useState } from 'react';
import { 
  Search, 
  Play, 
  Clock, 
  Plus,
  X,
  Edit2,
  Check
} from 'lucide-react';
import { TaskItem, TabType } from '../types';
import { tasksCatalog } from '../mockData';
import { MathDisplay } from './MathDisplay';
import { SolarIcon } from './SolarIcon';
import { FileDropZone } from './FileDropZone';

interface LibraryViewProps {
  tasks?: TaskItem[];
  onSelectTask?: (task: TaskItem) => void;
  onSelectTab: (tab: TabType) => void;
  onOpenNewSession: () => void;
  onAddFileTasks?: (fileName: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ 
  tasks = tasksCatalog, 
  onSelectTask,
  onSelectTab, 
  onOpenNewSession,
  onAddFileTasks,
}) => {
  const [taskList, setTaskList] = useState<TaskItem[]>(tasks);
  const [searchQuery, setSearchQuery] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState<'all' | 'cs' | 'math' | 'physics' | 'custom'>('all');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editedTitle, setEditedTitle] = useState('');

  // Sync internal list if props change
  React.useEffect(() => {
    setTaskList(tasks);
  }, [tasks]);

  const hasCustomTasks = taskList.some(
    (t) => t.id.startsWith('custom-') || t.disciplineName.includes('.') || t.disciplineName.includes('…')
  );

  const filteredTasks = taskList.filter((task) => {
    const matchesSearch =
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

    const isCustom = task.id.startsWith('custom-') || task.disciplineName.includes('.') || task.disciplineName.includes('…');
    const matchesDiscipline = 
      disciplineFilter === 'all' 
        ? true 
        : disciplineFilter === 'custom' 
        ? isCustom 
        : task.discipline === disciplineFilter;

    return matchesSearch && matchesDiscipline;
  });

  const handleFileUpload = (file: { name: string; size: string; type: 'plan' | 'notes' }) => {
    if (onAddFileTasks) {
      onAddFileTasks(file.name);
    }
    setIsUploadOpen(false);
    setDisciplineFilter('custom');
  };

  const handleStartRename = (task: TaskItem) => {
    setEditingTaskId(task.id);
    setEditedTitle(task.title);
  };

  const handleSaveRename = (taskId: string) => {
    if (editedTitle.trim()) {
      setTaskList((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, title: editedTitle.trim() } : t))
      );
    }
    setEditingTaskId(null);
  };

  const handleOpenTask = (task: TaskItem) => {
    if (onSelectTask) {
      onSelectTask(task);
    } else {
      onSelectTab('session');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] p-6 space-y-6 bg-[#F8FAF9] dark:bg-[#0C1014] select-none">
      {/* File Drop Drawer if opened */}
      {isUploadOpen && (
        <div className="p-5 rounded-3xl bg-white dark:bg-[#161B22] border border-[#21A038]/40 shadow-xl relative animate-in slide-in-from-top-2 duration-200">
          <button
            onClick={() => setIsUploadOpen(false)}
            className="absolute top-4 right-4 p-1.5 rounded-full text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <FileDropZone
            onFileUploaded={handleFileUpload}
            title="Загрузи методичку, конспект или список задач"
            subtitle="ИИ автоматически разобьет документ на практические модули и добавит их в раздел «Ваши файлы»"
          />
        </div>
      )}

      {/* Search & Filters Bar with Action Buttons */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#161B22] border border-gray-100 dark:border-[#262C36] shadow-xs flex flex-col md:flex-row items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Поиск по теме, формуле или тегу (например: O(log N), Ньютон, Массивы)..."
            className="w-full bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#21A038]/30 focus:border-[#21A038]"
          />
        </div>

        {/* Discipline Filters — Tab named «Ваши файлы» */}
        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `Все (${taskList.length})` },
            { id: 'cs', label: 'Информатика' },
            { id: 'math', label: 'Математика' },
            { id: 'physics', label: 'Физика' },
            ...(hasCustomTasks ? [{ id: 'custom', label: 'Ваши файлы' }] : []),
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setDisciplineFilter(item.id as any)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                disciplineFilter === item.id
                  ? 'bg-[#EAF7EE] dark:bg-[#183124] text-[#21A038]'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Action Buttons: Загрузить файл & Новая задача */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            onClick={() => setIsUploadOpen(!isUploadOpen)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-[#21A038] text-gray-700 dark:text-gray-200 hover:text-[#21A038] text-xs font-semibold shadow-xs cursor-pointer active:scale-95 transition-all whitespace-nowrap"
            title="Загрузить документ или конспект"
          >
            <SolarIcon name="cloud-upload-bold" className="w-3.5 h-3.5 text-[#21A038]" />
            <span>Загрузить файл</span>
          </button>

          <button
            onClick={onOpenNewSession}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#21A038] hover:bg-[#1a852e] text-white text-xs font-semibold shadow-xs cursor-pointer active:scale-95 transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Новая задача</span>
          </button>
        </div>
      </div>

      {/* Clean Task Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTasks.map((task) => {
          const isBinarySearch = task.id === 'task-binary-search';
          const isCustom = task.id.startsWith('custom-') || task.disciplineName.includes('.') || task.disciplineName.includes('…');
          const isEditing = editingTaskId === task.id;

          return (
            <div
              key={task.id}
              className={`rounded-2xl bg-white dark:bg-[#161B22] border transition-all p-5 flex flex-col justify-between shadow-2xs hover:shadow-md ${
                isBinarySearch
                  ? 'border-[#21A038] ring-2 ring-[#21A038]/30 bg-[#EAF7EE]/10'
                  : 'border-gray-100 dark:border-[#262C36] hover:border-gray-300 dark:hover:border-gray-700'
              }`}
            >
              <div>
                {/* Discipline Tag / File Name Badge & Level Text */}
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  {isCustom ? (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#EAF7EE] dark:bg-[#153422] text-[#12461D] dark:text-[#8FE0A5] flex items-center gap-1 border border-[#21A038]/30 max-w-[170px] truncate">
                      <SolarIcon name="document-text-bold" className="w-3 h-3 text-[#21A038] flex-shrink-0" />
                      <span className="truncate">{task.disciplineName}</span>
                    </span>
                  ) : (
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                        task.discipline === 'cs'
                          ? 'bg-[#EAF7EE] text-[#21A038]'
                          : task.discipline === 'math'
                          ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400'
                          : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {task.disciplineName}
                    </span>
                  )}

                  {/* Level — Pure colored text without any background pill! */}
                  <span
                    className={`text-xs font-semibold ${
                      task.complexity === 'Базовый'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : task.complexity === 'Средний'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {task.complexity}
                  </span>
                </div>

                {/* Title with User Rename Capability */}
                <div className="flex items-start justify-between gap-2 mb-1.5 group">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 w-full">
                      <input
                        type="text"
                        value={editedTitle}
                        onChange={(e) => setEditedTitle(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveRename(task.id)}
                        autoFocus
                        className="flex-1 bg-gray-50 dark:bg-gray-800 border border-[#21A038] rounded-lg px-2 py-1 text-sm text-gray-900 dark:text-white focus:outline-none"
                      />
                      <button
                        onClick={() => handleSaveRename(task.id)}
                        className="p-1 rounded-md bg-[#21A038] text-white hover:bg-[#1a852e]"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <h3 className="font-display font-bold text-base text-gray-900 dark:text-gray-100 flex-1">
                        {task.title}
                      </h3>
                      {isCustom && (
                        <button
                          onClick={() => handleStartRename(task)}
                          title="Переименовать этот блок"
                          className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-opacity p-0.5"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-3 line-clamp-2">
                  {task.description}
                </p>

                {/* Tags without '#' hashtag — Clean search tags & LaTeX */}
                <div className="flex flex-wrap items-center gap-1.5 mb-4">
                  {task.tags.map((tag, idx) => {
                    const cleanTag = tag.replace(/^#/, '');
                    const isMath = cleanTag.includes('\\') || cleanTag.includes('=') || cleanTag.includes('log') || cleanTag.includes('int');

                    return (
                      <span
                        key={idx}
                        className="text-[11px] px-2.5 py-0.5 rounded-md bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-100 dark:border-gray-700 inline-flex items-center font-medium"
                      >
                        {isMath ? (
                          <MathDisplay math={cleanTag} inline={true} />
                        ) : (
                          cleanTag
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Card Action */}
              <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs text-gray-400">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{task.timeEstimate}</span>
                </div>

                <button
                  onClick={() => handleOpenTask(task)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    task.status === 'completed'
                      ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200'
                      : task.status === 'in_progress'
                      ? 'bg-[#21A038] text-white hover:bg-[#1a852e] shadow-xs'
                      : 'bg-white dark:bg-gray-800 text-[#21A038] border border-[#21A038] hover:bg-[#EAF7EE]'
                  }`}
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>
                    {task.status === 'completed'
                      ? 'Повторить'
                      : task.status === 'in_progress'
                      ? 'Продолжить'
                      : 'Начать занятие'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
