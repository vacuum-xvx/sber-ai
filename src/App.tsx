import React, { useState, useEffect, useCallback } from 'react';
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
import { learningApi, type Course, type Subject } from './personalLearningApi';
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
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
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

  const handleLogin = (name?: string) => {
    if (name && name.trim()) {
      setUser((prev) => ({ ...prev, name: name.trim() }));
    }
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
  };

  const [personalCourses, setPersonalCourses] = useState<Course[]>([]);
  const [selectedBuiltInCourseId, setSelectedBuiltInCourseId] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      try {
        const math = await learningApi.courses('math', signal);
        const [physics, cs] = await Promise.all([
          learningApi.courses('physics', signal),
          learningApi.courses('cs', signal),
        ]);
        if (!signal.aborted) setPersonalCourses([...math, ...physics, ...cs]);
      } catch {
        // The library can retry loading courses when opened.
      }
    })();
    return () => controller.abort();
  }, []);

  const updatePersonalCourses = useCallback((subject: Subject, courses: Course[]) => {
    setPersonalCourses((current) => [
      ...current.filter((course) => course.subject !== subject), ...courses,
    ]);
  }, []);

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

  // If not authenticated, render the clean Login Page with mascot
  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] font-sans">
      {/* Left Sidebar — Last started dialog highlighted in green! */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => {
          if (tab === 'library') {
            setSelectedCourse(null);
            setSelectedBuiltInCourseId(null);
          }
          setCurrentTab(tab);
        }}
        personalCourses={personalCourses}
        onSelectBuiltInCourse={(id) => {
          setSelectedCourse(null);
          setSelectedBuiltInCourseId(id);
          setCurrentTab('library');
        }}
        onSelectCourse={(course) => {
          setSelectedBuiltInCourseId(null);
          setSelectedCourse(course);
          setCurrentTab('library');
        }}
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
            key={selectedCourse?.id ?? selectedBuiltInCourseId ?? 'catalog'}
            initialBuiltInCourseId={selectedBuiltInCourseId}
            selectedCourse={selectedCourse}
            onCoursesChanged={updatePersonalCourses}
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
