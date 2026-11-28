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
import { ProfileView } from './components/ProfileView';
import { LoginView } from './components/LoginView';
import { NewSessionModal, StartSessionOptions } from './components/NewSessionModal';
import type { TelegramLesson } from './components/TelegramAccount';
import { SolarIcon } from './components/SolarIcon';

const disciplineBadges: Record<TaskItem['discipline'], React.ReactNode> = {
  cs: <Code2 className="w-4 h-4 text-[#21A038]" />,
  math: <span className="font-mono text-sm font-bold text-[#21A038]">Σ</span>,
  physics: <Atom className="w-4 h-4 text-[#21A038]" />,
};

export const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [currentTab, setCurrentTab] = useState<TabType>('session');
  const [user, setUser] = useState(initialUser);
  const tasks = tasksCatalog;
  const [taskFocusRequest, setTaskFocusRequest] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const topicId = selectedTask?.id ?? "task-binary-search";
  const [activeSession, setActiveSession] = useState<SessionResponse | null>(null);
  const [newSessionCommand, setNewSessionCommand] = useState<NewSessionCommand | null>(null);
  const [resumeVersion, setResumeVersion] = useState(0);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => setIsDarkMode((prev) => !prev);

  const handleLogin = (name?: string) => {
    if (name && name.trim()) {
      setUser((prev) => ({ ...prev, name: name.trim() }));
    }
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
  };

  const totalSteps = activeSession?.progress.total ?? (selectedTask && topicId !== "task-binary-search" ? 2 : 7);
  const currentStep = activeSession?.progress.completed ?? 0;

  // Derive header title and badge from current tab (Clean context, NO sidebar repetitions!)
  const getHeaderMeta = () => {
    switch (currentTab) {
      case 'home':
        return { title: 'Обзор обучения', badge: <Home className="w-4 h-4 text-[#21A038]" /> };
      case 'progress':
        return { title: 'Аналитика и дерево навыков', badge: <BarChart2 className="w-4 h-4 text-[#21A038]" /> };
      case 'library':
        return { title: 'Курсы и планы', badge: <Bookmark className="w-4 h-4 text-[#21A038]" /> };
      case 'discipline_math':
        return { title: 'Высшая математика', badge: disciplineBadges.math };
      case 'discipline_physics':
        return { title: 'Общая физика', badge: disciplineBadges.physics };
      case 'discipline_cs':
        return { title: 'Алгоритмы и структуры данных', badge: disciplineBadges.cs, totalSteps: 5, currentStep: 2 };
      case 'profile':
        return { title: 'Параметры профиля', badge: <SolarIcon name="user-circle-bold" className="w-4 h-4 text-[#21A038]" /> };
      case 'session':
        return {
          title: selectedTask?.title ?? 'Бинарный поиск',
          badge: disciplineBadges[selectedTask?.discipline ?? 'cs'],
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
    const task = tasks.find((item) => item.id === taskId) || tasksCatalog.find((item) => item.id === taskId);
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

  const resumeTelegram = (lesson: TelegramLesson) => {
    const topic = lesson.topic_id ?? 'task-binary-search';
    const task = tasksCatalog.find((item) => item.id === topic);
    if (!task) return;
    const key = topic === 'task-binary-search' ? 'aporia_session_id' : `aporia_session_id:${topic}`;
    localStorage.setItem(key, lesson.session_id);
    setSelectedTask(task);
    setActiveSession(null);
    setNewSessionCommand(null);
    setResumeVersion((version) => version + 1);
    setCurrentTab('session');
  };

  // If not authenticated, render the clean Login Page with mascot
  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] font-sans">
      {/* Left Sidebar — Last started dialog highlighted in green! */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenNewSession={() => setIsNewSessionOpen(true)}
        onOpenSettings={() => setCurrentTab('profile')}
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
          isSessionActive={activeSession?.status === 'active'}
          concepts={activeSession?.concepts}
          currentConcept={activeSession?.current_concept}
          taskTitle={selectedTask?.title ?? 'Бинарный поиск'}
          onReturnToTask={() => {
            setCurrentTab('session');
            setTaskFocusRequest((request) => request + 1);
          }}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
        />

        {/* Keep ChatSession mounted so live Socratic session & scroll state persist across tabs */}
        <div className={currentTab === 'session' ? 'flex-1 flex flex-col min-h-0' : 'hidden'}>
          <ChatSession
            key={`${topicId}:${resumeVersion}`}
            topicId={topicId}
            focusRequest={taskFocusRequest}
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
            tasks={tasks}
            onSelectTab={setCurrentTab}
            onSelectTask={handleSelectTask}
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
        {currentTab === 'profile' && (
          <ProfileView
            user={user}
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
            onLogout={handleLogout}
            activeSessionId={activeSession?.session_id}
            onResumeTelegram={resumeTelegram}
          />
        )}
      </main>

      {/* New Session Modal */}
      <NewSessionModal
        isOpen={isNewSessionOpen}
        onClose={() => setIsNewSessionOpen(false)}
        onStartSession={handleStartNewSession}
      />
    </div>
  );
};
