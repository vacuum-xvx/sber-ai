import React, { useState, useEffect, useRef } from 'react';
import { Home, BarChart2, Bookmark, Code2, Atom, Menu } from 'lucide-react';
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
import { ProfileView, type SocraticLevel } from './components/ProfileView';
import { LoginView } from './components/LoginView';
import { NewSessionModal, StartSessionOptions } from './components/NewSessionModal';
import type { TelegramLesson } from './components/TelegramAccount';
import { SolarIcon } from './components/SolarIcon';

const preferencesKey = 'aporia.preferences';
const defaultPreferences = { isDarkMode: false, socraticLevel: 'moderate' as SocraticLevel };

function readPreferences(): typeof defaultPreferences {
  try {
    const stored = JSON.parse(localStorage.getItem(preferencesKey) ?? 'null');
    return {
      isDarkMode: stored?.isDarkMode === true,
      socraticLevel: stored?.socraticLevel === 'soft' || stored?.socraticLevel === 'strict'
        ? stored.socraticLevel
        : defaultPreferences.socraticLevel,
    };
  } catch {
    return defaultPreferences;
  }
}

const disciplineBadges: Record<TaskItem['discipline'], React.ReactNode> = {
  cs: <Code2 className="w-4 h-4 text-[#21A038]" />,
  math: <span className="font-mono text-sm font-bold text-[#21A038]">Σ</span>,
  physics: <Atom className="w-4 h-4 text-[#21A038]" />,
};

export const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [currentTab, setCurrentTab] = useState<TabType>('session');
  const [librarySubject, setLibrarySubject] = useState<TaskItem['discipline']>();
  const [user, setUser] = useState(initialUser);
  const tasks = tasksCatalog;
  const [preferences, setPreferences] = useState(readPreferences);
  const { isDarkMode, socraticLevel } = preferences;
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const navigation = useRef<HTMLDialogElement>(null);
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

  const updatePreferences = (changes: Partial<typeof preferences>) => {
    const next = { ...preferences, ...changes };
    try {
      localStorage.setItem(preferencesKey, JSON.stringify(next));
      setPreferences(next);
      return true;
    } catch {
      return false;
    }
  };

  const toggleDarkMode = () => updatePreferences({ isDarkMode: !isDarkMode });

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) navigation.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const rootStyle = document.documentElement.style;
    const updateKeyboardHeight = () => {
      const keyboardOpen = viewport.scale === 1 && viewport.height < window.innerHeight - 100;
      if (keyboardOpen) rootStyle.setProperty('--app-viewport-height', `${viewport.height}px`);
      else rootStyle.removeProperty('--app-viewport-height');
    };
    viewport.addEventListener('resize', updateKeyboardHeight);
    return () => {
      viewport.removeEventListener('resize', updateKeyboardHeight);
      rootStyle.removeProperty('--app-viewport-height');
    };
  }, []);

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

  const openLibrary = (subject?: TaskItem['discipline']) => {
    setLibrarySubject(subject);
    setCurrentTab('library');
  };

  const selectTab = (tab: TabType) => {
    if (tab === 'library') openLibrary();
    else setCurrentTab(tab);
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

  const sidebarProps = {
    currentTab,
    onSelectTab: (tab: TabType) => {
      navigation.current?.close();
      selectTab(tab);
    },
    onOpenNewSession: () => {
      navigation.current?.close();
      setIsNewSessionOpen(true);
    },
    onOpenSettings: () => {
      navigation.current?.close();
      setCurrentTab('profile');
    },
    user,
    activeSession,
    activeTopicId: topicId,
    onSelectRecentTask: (taskId: string) => {
      navigation.current?.close();
      handleSelectTaskById(taskId);
    },
  };

  return (
    <div className="app-viewport flex w-full overflow-hidden bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] font-sans">
      <div className="hidden shrink-0 md:block">
        <Sidebar {...sidebarProps} />
      </div>
      <dialog
        ref={navigation}
        id="mobile-navigation"
        aria-label="Навигация"
        className="inset-y-0 left-0 h-full max-h-none w-[min(20rem,90vw)] max-w-none overflow-hidden text-inherit backdrop:bg-black/50"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <Sidebar {...sidebarProps} onClose={() => navigation.current?.close()} />
      </dialog>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header
          title={headerMeta.title}
          navigationToggle={
            <button type="button" aria-label="Открыть меню" aria-haspopup="dialog" aria-controls="mobile-navigation"
              className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 md:hidden"
              onClick={(event) => {
                event.currentTarget.focus();
                navigation.current?.showModal();
                navigation.current?.querySelector('button')?.focus();
              }}>
              <Menu className="size-5" aria-hidden="true" />
            </button>
          }
          badgeNode={headerMeta.badge}
          totalSteps={currentTab === 'session' ? totalSteps : 0}
          currentStep={currentStep}
          isSessionActive={activeSession?.status === 'active'}
          concepts={activeSession?.concepts}
          currentConcept={activeSession?.current_concept}
          hintLevel={activeSession?.hint_level ?? 0}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
        />

        {/* Keep ChatSession mounted so live Socratic session & scroll state persist across tabs */}
        <div className={currentTab === 'session' ? 'flex-1 flex flex-col min-h-0' : 'hidden'}>
          <ChatSession
            key={`${topicId}:${resumeVersion}`}
            topicId={topicId}
            onSessionChange={setActiveSession}
            newSessionCommand={newSessionCommand}
          />
        </div>

        {currentTab === 'home' && (
          <DashboardView
            user={user}
            onSelectTab={selectTab}
            onOpenNewSession={() => setIsNewSessionOpen(true)}
          />
        )}
        {currentTab === 'progress' && (
          <ProgressView user={user} onSelectTab={selectTab} />
        )}
        {currentTab === 'library' && (
          <LibraryView
            tasks={tasks}
            subjectFilter={librarySubject}
            onSelectTab={selectTab}
            onSelectTask={handleSelectTask}
          />
        )}
        {currentTab === 'discipline_math' && (
          <DisciplineView discipline="math" onOpenLibrary={openLibrary} onSelectTask={handleSelectTaskById} />
        )}
        {currentTab === 'discipline_physics' && (
          <DisciplineView discipline="physics" onOpenLibrary={openLibrary} onSelectTask={handleSelectTaskById} />
        )}
        {currentTab === 'discipline_cs' && (
          <DisciplineView discipline="cs" onOpenLibrary={openLibrary} onSelectTask={handleSelectTaskById} />
        )}
        {currentTab === 'profile' && (
          <ProfileView
            user={user}
            isDarkMode={isDarkMode}
            socraticLevel={socraticLevel}
            onChangeSocraticLevel={(value) => updatePreferences({ socraticLevel: value })}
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
