import React, { useState, useEffect } from 'react';
import { Home, BarChart2, Bookmark, Code2, Atom } from 'lucide-react';
import { TabType, TaskItem } from './types';
import { initialUser, tasksCatalog } from './mockData';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ChatSession } from './components/ChatSession';
import { DashboardView } from './components/DashboardView';
import { ProgressView } from './components/ProgressView';
import { LibraryView } from './components/LibraryView';
import { DisciplineView } from './components/DisciplineView';
import { ProfileView } from './components/ProfileView';
import { LoginView } from './components/LoginView';
import { NewSessionModal } from './components/NewSessionModal';
import { SolarIcon } from './components/SolarIcon';

export const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [currentTab, setCurrentTab] = useState<TabType>('session');
  const [user, setUser] = useState(initialUser);
  const [tasks, setTasks] = useState<TaskItem[]>(tasksCatalog);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);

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

  const handleAddFileTasks = (fileName: string) => {
    const base = fileName.replace(/\.[^.]+$/, '');
    const shortFile = fileName.length > 14 ? fileName.slice(0, 11) + '…' : fileName;
    const newTasks: TaskItem[] = [
      {
        id: 'custom-' + Date.now() + '-1',
        title: `${base}: Теория и формулы`,
        discipline: 'cs',
        disciplineName: shortFile,
        complexity: 'Базовый',
        timeEstimate: '15 мин',
        status: 'not_started',
        progressPercent: 0,
        tags: ['Конспект', base],
        description: `Адаптивный разбор определений, извлеченных из документа ${fileName}.`,
      },
      {
        id: 'custom-' + Date.now() + '-2',
        title: `${base}: Практические алгоритмы`,
        discipline: 'cs',
        disciplineName: shortFile,
        complexity: 'Средний',
        timeEstimate: '25 мин',
        status: 'not_started',
        progressPercent: 0,
        tags: ['Практика', base],
        description: `Решение типовых задач и доказательство формул по материалам документа.`,
      },
    ];
    setTasks((prev) => [...newTasks, ...prev]);
  };

  // Derive header title and badge from current tab (Clean context, NO sidebar repetitions!)
  const getHeaderMeta = () => {
    switch (currentTab) {
      case 'session':
        return { title: 'Бинарный поиск', badge: <Code2 className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
      case 'home':
        return { title: 'Обзор обучения', badge: <Home className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
      case 'progress':
        return { title: 'Аналитика и дерево навыков', badge: <BarChart2 className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
      case 'library':
        return { title: 'Каталог заданий и тем', badge: <Bookmark className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
      case 'discipline_math':
        return { title: 'Высшая математика', badge: <span className="font-mono text-sm font-bold text-[#21A038]">Σ</span>, totalSteps: 5, currentStep: 2 };
      case 'discipline_physics':
        return { title: 'Общая физика', badge: <Atom className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
      case 'discipline_cs':
        return { title: 'Алгоритмы и структуры данных', badge: <Code2 className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
      case 'profile':
        return { title: 'Параметры аккаунта', badge: <SolarIcon name="user-circle-bold" className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
      default:
        return { title: 'Бинарный поиск', badge: <Code2 className="w-4 h-4 text-[#21A038]" />, totalSteps: 5, currentStep: 2 };
    }
  };

  // If not authenticated, render the clean Login Page with mascot
  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} />;
  }

  const headerMeta = getHeaderMeta();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] font-sans">
      {/* Left Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenNewSession={() => setIsNewSessionOpen(true)}
        onOpenSettings={() => setCurrentTab('profile')}
        user={user}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header */}
        <Header
          title={headerMeta.title}
          badgeNode={headerMeta.badge}
          totalSteps={headerMeta.totalSteps}
          currentStep={headerMeta.currentStep}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
        />

        {/* Tab View Switcher */}
        {currentTab === 'session' && <ChatSession />}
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
            onOpenNewSession={() => setIsNewSessionOpen(true)}
            onAddFileTasks={handleAddFileTasks}
          />
        )}
        {currentTab === 'discipline_math' && (
          <DisciplineView discipline="math" onSelectTab={setCurrentTab} />
        )}
        {currentTab === 'discipline_physics' && (
          <DisciplineView discipline="physics" onSelectTab={setCurrentTab} />
        )}
        {currentTab === 'discipline_cs' && (
          <DisciplineView discipline="cs" onSelectTab={setCurrentTab} />
        )}
        {currentTab === 'profile' && (
          <ProfileView
            user={user}
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* New Session Modal */}
      <NewSessionModal
        isOpen={isNewSessionOpen}
        onClose={() => setIsNewSessionOpen(false)}
        onStartSession={(tab) => setCurrentTab(tab)}
      />
    </div>
  );
};
