import type { TelegramLesson } from './components/TelegramAccount';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Home, BarChart2, Bookmark, Code2, Atom, ArrowLeft, Menu } from 'lucide-react';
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
import { learningApi, type Course, type Subject } from './personalLearningApi';
import { readNavigation, saveNavigation } from './navigationStorage';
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

interface Location {
  tab: TabType;
  task: TaskItem | null;
  builtInCourseId: string | null;
  personalCourse: Course | null;
  librarySubject?: TaskItem['discipline'];
}

const NAVIGATION_KEY = 'aporia.navigation.v1';
const PROFILE_KEY = 'aporia.local-profile.v1';
const initialLocation: Location = {
  tab: 'home', task: null, builtInCourseId: null, personalCourse: null,
};

function readLocalProfile() {
  try {
    return localStorage.getItem(PROFILE_KEY);
  } catch {
    return null;
  }
}

export const App: React.FC = () => {
  const [profileName, setProfileName] = useState(readLocalProfile);
  const savedNavigation = useRef(readNavigation<{ location: Location; history: Location[] }>(NAVIGATION_KEY));
  const [location, setLocation] = useState<Location>(() => savedNavigation.current?.location ?? initialLocation);
  const [backStack, setBackStack] = useState<Location[]>(() => savedNavigation.current?.history ?? []);
  const libraryBack = useRef<(() => void) | null>(null);
  const registerLibraryBack = useCallback((action: (() => void) | null) => {
    libraryBack.current = action;
  }, []);
  const {
    tab: currentTab, task: selectedTask, builtInCourseId: selectedBuiltInCourseId,
    personalCourse: selectedCourse, librarySubject,
  } = location;
  const user = useMemo(() => ({ ...initialUser, name: profileName ?? initialUser.name }), [profileName]);
  const tasks = tasksCatalog;
  const [taskFocusRequest, setTaskFocusRequest] = useState(0);
  const [preferences, setPreferences] = useState(readPreferences);
  const { isDarkMode, socraticLevel } = preferences;
  const navigation = useRef<HTMLDialogElement>(null);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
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

  useEffect(() => {
    saveNavigation(NAVIGATION_KEY, { location, history: backStack });
  }, [location, backStack]);

  const handleLogin = (name?: string) => {
    const nextName = name?.trim() || initialUser.name;
    setProfileName(nextName);
    try {
      localStorage.setItem(PROFILE_KEY, nextName);
    } catch {
      // The profile remains available until the page is closed.
    }
  };

  const handleLogout = () => {
    setProfileName(null);
    setLocation(initialLocation);
    setBackStack([]);
    try {
      localStorage.removeItem(PROFILE_KEY);
    } catch {
      // The in-memory profile has already been cleared.
    }
  };

  const [personalCourses, setPersonalCourses] = useState<Course[]>([]);
  const visiblePersonalCourses = personalCourses.filter(
    ({ title }) => !['линал', 'бд'].includes(title.trim().toLocaleLowerCase('ru')),
  );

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

  function showLocation(next: Location) {
    if (next.task?.id !== location.task?.id) {
      setActiveSession(null);
      setNewSessionCommand(null);
    }
    setLocation(next);
  }

  function navigate(next: Location) {
    if (
      next.tab === location.tab && next.task?.id === location.task?.id &&
      next.builtInCourseId === location.builtInCourseId &&
      next.librarySubject === location.librarySubject &&
      next.personalCourse?.id === location.personalCourse?.id
    ) return;

    setBackStack((previous) => [...previous.slice(-99), location]);
    showLocation(next);
  }

  function selectTab(tab: TabType) {
    navigate({
      ...location, tab,
      ...(tab === 'library' ? { builtInCourseId: null, personalCourse: null, librarySubject: undefined } : {}),
    });
  }

  function goBack() {
    if (currentTab === 'library' && libraryBack.current) {
      libraryBack.current();
      return;
    }
    const previous = backStack[backStack.length - 1];
    if (previous) {
      setBackStack((stack) => stack.slice(0, -1));
      showLocation(previous);
    } else if (currentTab !== 'home') {
      showLocation({ ...location, tab: 'home' });
    }
  }

  const openBuiltInCourse = (id: string) => navigate({
    ...location, tab: 'library', builtInCourseId: id, personalCourse: null, librarySubject: undefined,
  });

  const openPersonalCourse = (personalCourse: Course) => navigate({
    ...location, tab: 'library', builtInCourseId: null, personalCourse, librarySubject: undefined,
  });

  const handleSelectTask = (task: TaskItem) => navigate({ ...location, tab: 'session', task });

  const handleSelectTaskById = (taskId: string) => {
    const task = tasks.find((item) => item.id === taskId) || tasksCatalog.find((item) => item.id === taskId);
    if (task) handleSelectTask(task);
  };

  const openLibrary = (librarySubject: TaskItem['discipline']) => navigate({
    ...location, tab: 'library', builtInCourseId: null, personalCourse: null, librarySubject,
  });

  const handleStartNewSession = (tab: TabType, options?: StartSessionOptions) => {
    const task = options?.topicId ? tasks.find(({ id }) => id === options.topicId) : undefined;
    if (task) handleSelectTask(task);
    else selectTab(tab);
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
    setActiveSession(null);
    setNewSessionCommand(null);
    setResumeVersion((version) => version + 1);
    navigate({ ...location, tab: 'session', task });
  };

  // If not authenticated, render the clean Login Page with mascot
  if (!profileName) {
    return <LoginView onLogin={handleLogin} />;
  }

  const sidebarProps = {
    currentTab,
    personalCourses: visiblePersonalCourses,
    onSelectBuiltInCourse: (id: string) => {
      navigation.current?.close();
      openBuiltInCourse(id);
    },
    onSelectCourse: (personalCourse: Course) => {
      navigation.current?.close();
      openPersonalCourse(personalCourse);
    },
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
      selectTab('profile');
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
            <div className="flex shrink-0 items-center">
              <button type="button" aria-label="Открыть меню" aria-haspopup="dialog" aria-controls="mobile-navigation"
                className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 md:hidden"
                onClick={(event) => {
                  event.currentTarget.focus();
                  navigation.current?.showModal();
                  navigation.current?.querySelector('button')?.focus();
                }}>
                <Menu className="size-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={goBack}
                disabled={!backStack.length && currentTab === 'home'}
                aria-label="Назад" title="Назад"
                className="grid size-9 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-[#EAF7EE] hover:text-[#147C2B] disabled:opacity-35 dark:text-gray-300 dark:hover:bg-[#183124]">
                <ArrowLeft size={18} aria-hidden="true" />
              </button>
            </div>
          }
          badgeNode={headerMeta.badge}
          totalSteps={currentTab === 'session' || activeSession ? totalSteps : 0}
          currentStep={currentStep}
          isSessionActive={activeSession?.status === 'active'}
          concepts={activeSession?.concepts}
          currentConcept={activeSession?.current_concept}
          taskTitle={selectedTask?.title ?? 'Бинарный поиск'}
          onReturnToTask={() => {
            selectTab('session');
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
            personalCourses={visiblePersonalCourses}
            onSelectCourse={openPersonalCourse}
            onSelectBuiltInCourse={openBuiltInCourse}
            onSelectTab={selectTab}
            onOpenNewSession={() => setIsNewSessionOpen(true)}
          />
        )}
        {currentTab === 'progress' && (
          <ProgressView user={user} onSelectTab={selectTab} />
        )}
        <div className={currentTab === 'library' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
          <LibraryView
            key={selectedCourse?.id ?? selectedBuiltInCourseId ?? librarySubject ?? 'catalog'}
            initialBuiltInCourseId={selectedBuiltInCourseId}
            onOpenBuiltInCourse={openBuiltInCourse}
            registerBack={registerLibraryBack}
            onBackToCatalog={() => {
              const previous = backStack[backStack.length - 1];
              if (previous?.tab === 'library' && !previous.builtInCourseId && !previous.personalCourse && !previous.librarySubject) goBack();
              else selectTab('library');
            }}
            selectedCourse={selectedCourse}
            personalCourses={visiblePersonalCourses}
            onOpenPersonalCourse={openPersonalCourse}
            onCoursesChanged={updatePersonalCourses}
            tasks={tasks}
            subjectFilter={librarySubject}
            onSelectTab={selectTab}
            onSelectTask={handleSelectTask}
          />
        </div>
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
