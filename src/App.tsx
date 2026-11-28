import React, { useState, useEffect } from 'react';
import { Home, BarChart2, Bookmark, Code2, Atom } from 'lucide-react';
import { TabType, TaskItem } from './types';
import { SessionResponse } from './api';
import { initialUser, tasksCatalog } from './mockData';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ChatSession, NewSessionCommand } from './components/ChatSession';
import { DashboardView } from './components/DashboardView';
import { ProgressView } from './components/ProgressView';
import { LibraryView } from './components/LibraryView';
import { DisciplineView } from './components/DisciplineView';
import { NewSessionModal, StartSessionOptions } from './components/NewSessionModal';
import { SettingsModal } from './components/SettingsModal';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<TabType>('session');
  const [user] = useState(initialUser);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const topicId = selectedTask?.id ?? "task-binary-search";
  const [activeSession, setActiveSession] = useState<SessionResponse | null>(null);
  const [newSessionCommand, setNewSessionCommand] = useState<NewSessionCommand | null>(null);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => setIsDarkMode((prev) => !prev);

  const totalSteps = activeSession?.progress.total ?? (selectedTask && topicId !== "task-binary-search" ? 2 : 7);
  const currentStep = activeSession?.progress.completed ?? 0;

  const getHeaderMeta = () => {
    switch (currentTab) {
      case 'session':
        return {
          title: selectedTask?.title ?? 'Бинарный поиск',
          badge: <Code2 className="w-4 h-4 text-[#21A038]" />,
        };
      case 'home':
        return {
          title: 'Главная',
          badge: <Home className="w-4 h-4 text-[#21A038]" />,
        };
      case 'progress':
        return {
          title: 'Мой прогресс',
          badge: <BarChart2 className="w-4 h-4 text-[#21A038]" />,
        };
      case 'library':
        return {
          title: 'Библиотека задач',
          badge: <Bookmark className="w-4 h-4 text-[#21A038]" />,
        };
      case 'discipline_math':
        return {
          title: 'Математика',
          badge: <span className="font-mono text-sm font-bold">Σ</span>,
        };
      case 'discipline_physics':
        return {
          title: 'Физика',
          badge: <Atom className="w-4 h-4 text-[#21A038]" />,
        };
      case 'discipline_cs':
        return {
          title: 'Информатика',
          badge: <Code2 className="w-4 h-4 text-[#21A038]" />,
        };
      default:
        return {
          title: 'Бинарный поиск',
          badge: <Code2 className="w-4 h-4 text-[#21A038]" />,
        };
    }
  };

  const headerMeta = getHeaderMeta();

  const handleSelectTask = (task: TaskItem) => {
    if (task.id !== topicId) {
      setActiveSession(null);
      setNewSessionCommand(null);
    }
    setSelectedTask(task);
    setCurrentTab('session');
  };

  const handleSelectTaskById = (taskId: string) => {
    const task = tasksCatalog.find((item) => item.id === taskId);
    if (task) handleSelectTask(task);
  };

  const handleStartNewSession = (tab: TabType, options?: StartSessionOptions) => {
    setCurrentTab(tab);
    setNewSessionCommand((prev) => ({
      nonce: (prev?.nonce ?? 0) + 1,
      seed: options?.seed,
      initialTopicNote: options?.topicNote,
    }));
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] font-sans">
      {/* Left Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenNewSession={() => setIsNewSessionOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        user={user}
        activeSession={activeSession}
        activeTopicId={topicId}
        onSelectRecentTask={handleSelectTaskById}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header */}
        <Header
          title={headerMeta.title}
          badgeNode={headerMeta.badge}
          totalSteps={totalSteps}
          currentStep={currentStep}
          concepts={activeSession?.concepts}
          currentConcept={activeSession?.current_concept}
          hintLevel={activeSession?.hint_level ?? 0}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
        />

        {/* Keep ChatSession mounted so live Socratic session & scroll state persist across tabs */}
        <div className={currentTab === 'session' ? 'flex-1 flex flex-col min-h-0' : 'hidden'}>
          <ChatSession
            key={topicId}
            topicId={topicId}
            onSessionChange={setActiveSession}
            newSessionCommand={newSessionCommand}
          />
        </div>

        {currentTab === 'home' && (
          <DashboardView
            user={user}
            onSelectTab={setCurrentTab}
            onOpenNewSession={() => setIsNewSessionOpen(true)}
          />
        )}
        {currentTab === 'progress' && (
          <ProgressView user={user} onSelectTab={setCurrentTab} />
        )}
        {currentTab === 'library' && (
          <LibraryView
            onSelectTask={handleSelectTask}
            onOpenNewSession={() => setIsNewSessionOpen(true)}
          />
        )}
        {currentTab === 'discipline_math' && (
          <DisciplineView discipline="math" onSelectTab={setCurrentTab} onSelectTask={handleSelectTaskById} />
        )}
        {currentTab === 'discipline_physics' && (
          <DisciplineView discipline="physics" onSelectTab={setCurrentTab} onSelectTask={handleSelectTaskById} />
        )}
        {currentTab === 'discipline_cs' && (
          <DisciplineView discipline="cs" onSelectTab={setCurrentTab} onSelectTask={handleSelectTaskById} />
        )}
      </main>

      {/* Modals */}
      <NewSessionModal
        isOpen={isNewSessionOpen}
        onClose={() => setIsNewSessionOpen(false)}
        onStartSession={handleStartNewSession}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        user={user}
        isDarkMode={isDarkMode}
        onToggleDarkMode={toggleDarkMode}
      />
    </div>
  );
};
