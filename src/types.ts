export type TabType = 
  | 'session'
  | 'home'
  | 'progress'
  | 'library'
  | 'discipline_math'
  | 'discipline_physics'
  | 'discipline_cs';

export interface Message {
  id: string;
  sender: 'tutor' | 'student';
  text: string;
  timestamp: string;
  read?: boolean;
  hasVisualization?: boolean;
  codeSnippet?: string;
  isUnderstandingBreakthrough?: boolean;
  securityRedirected?: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  discipline: 'cs' | 'math' | 'physics';
  disciplineName: string;
  complexity: 'Базовый' | 'Средний' | 'Олимпиадный';
  timeEstimate: string;
  status: 'completed' | 'in_progress' | 'not_started';
  progressPercent: number;
  tags: string[];
  description: string;
}

export interface UserProfile {
  name: string;
  role: string;
  initials: string;
  avatarColor: string;
  sberIdLinked: boolean;
  streakDays: number;
  sberSpasiboBonus: number;
  level: number;
  xp: number;
  nextLevelXp: number;
}
