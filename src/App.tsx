import React, { useState, useEffect } from 'react';
import { TabType } from './types';
import { initialUser } from './mockData';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ChatSession } from './components/ChatSession';
import { DashboardView } from './components/DashboardView';
import { ProgressView } from './components/ProgressView';
import { LibraryView } from './components/LibraryView';
import { DisciplineView } from './components/DisciplineView';
import { NewSessionModal } from './components/NewSessionModal';
import { SettingsModal } from './components/SettingsModal';

export const App: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<TabType>('session');
  const [user, setUser] = useState(initialUser);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => setIsDarkMode((prev) => !prev);

  // Derive header title and badge from current tab
  const getHeaderMeta = () => {
    switch (currentTab) {
      case 'session':
        return { title: 'Бинарный поиск', badge: '</>', totalSteps: 5, currentStep: 2 };
      case 'home':
        return { title: 'Главная', badge: '🏠', totalSteps: 5, currentStep: 2 };
      case 'progress':
        return { title: 'Мой прогресс', badge: '📊', totalSteps: 5, currentStep: 2 };
      case 'library':
        return { title: 'Библиотека задач', badge: '🔖', totalSteps: 5, currentStep: 2 };
      case 'discipline_math':
        return { title: 'Математика', badge: 'Σ', totalSteps: 5, currentStep: 2 };
      case 'discipline_physics':
        return { title: 'Физика', badge: '⚛', totalSteps: 5, currentStep: 2 };
      case 'discipline_cs':
        return { title: 'Информатика', badge: '</>', totalSteps: 5, currentStep: 2 };
      default:
        return { title: 'Бинарный поиск', badge: '</>', totalSteps: 5, currentStep: 2 };
    }
  };

  const headerMeta = getHeaderMeta();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAF9] dark:bg-[#0C1014] text-[#12161A] dark:text-[#E6EDF3] font-sans">
      {/* Left Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        onOpenNewSession={() => setIsNewSessionOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        user={user}
      />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header */}
        <Header
          title={headerMeta.title}
          disciplineCode={headerMeta.badge}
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
            onSelectTab={setCurrentTab}
            onOpenNewSession={() => setIsNewSessionOpen(true)}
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
      </main>

      {/* Modals */}
      <NewSessionModal
        isOpen={isNewSessionOpen}
        onClose={() => setIsNewSessionOpen(false)}
        onStartSession={(tab) => setCurrentTab(tab)}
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
