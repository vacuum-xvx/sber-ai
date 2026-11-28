import { TaskItem, UserProfile, Message } from './types';

export const initialUser: UserProfile = {
  name: 'Алексей К.',
  role: 'Студент',
  initials: 'АК',
  avatarColor: '#21A038',
  sberIdLinked: true,
  streakDays: 14,
  sberSpasiboBonus: 480,
  level: 4,
  xp: 1350,
  nextLevelXp: 2000,
};

export const initialMessages: Message[] = [
  {
    id: 'm1',
    sender: 'tutor',
    text: 'С чего бы ты начал поиск числа в отсортированном массиве?',
    timestamp: '14:27',
  },
  {
    id: 'm2',
    sender: 'student',
    text: 'Дай просто готовый код.',
    timestamp: '14:28',
    read: true,
  },
  {
    id: 'm3',
    sender: 'tutor',
    text: 'Как можно определить, в какой половине массива находится число 17?',
    timestamp: '14:28',
    hasVisualization: true,
  },
  {
    id: 'm4',
    sender: 'tutor',
    text: 'Сравни 17 с серединным элементом. Что это говорит о том, где дальше искать число?',
    timestamp: '14:29',
  },
];

const demoTaskDetails: Pick<TaskItem, 'id' | 'title' | 'discipline' | 'disciplineName' | 'description'>[] = [
  { id: 'task-binary-search-implementation', title: 'Реализация бинарного поиска',
    discipline: 'cs', disciplineName: 'Информатика',
    description: 'Написание алгоритма и трассировка поиска отсутствующего элемента.' },
  { id: 'task-limit-no-lhopital', title: 'Предел без правила Лопиталя',
    discipline: 'math', disciplineName: 'Математика',
    description: 'Вычисление предела с обоснованием алгебраического преобразования.' },
  { id: 'task-pythagoras-proof', title: 'Доказательство теоремы Пифагора',
    discipline: 'math', disciplineName: 'Математика',
    description: 'Доказательство сравнением площадей и проверка обратной теоремы.' },
  { id: 'task-newton-incline-reasoning', title: 'Наклонная плоскость и трение',
    discipline: 'physics', disciplineName: 'Физика',
    description: 'Применение второго закона Ньютона к бруску на наклонной плоскости.' },
  { id: 'task-linked-list-implementation', title: 'Реализация односвязного списка',
    discipline: 'cs', disciplineName: 'Информатика',
    description: 'Реализация вставки и удаления в начале списка.' },
];

export const demoTasks: TaskItem[] = demoTaskDetails.map((task) => ({
  ...task,
  complexity: 'Средний',
  timeEstimate: '20 мин',
  status: 'not_started',
  progressPercent: 0,
  tags: [],
}));

export const tasksCatalog: TaskItem[] = [
  ...demoTasks,
  {
    id: 'task-binary-search',
    title: 'Бинарный поиск',
    discipline: 'cs',
    disciplineName: 'Информатика',
    complexity: 'Базовый',
    timeEstimate: '15 мин',
    status: 'in_progress',
    progressPercent: 40,
    tags: ['Массивы', 'Алгоритмы'],
    description: 'Разработай алгоритм поиска элемента в упорядоченном массиве.',
  },
  {
    id: 'task-newton-incline',
    title: 'Наклонная плоскость с трением',
    discipline: 'physics',
    disciplineName: 'Физика',
    complexity: 'Базовый',
    timeEstimate: '20 мин',
    status: 'not_started',
    progressPercent: 0,
    tags: ['Механика', 'Трение', 'Динамика'],
    description: 'Найди ускорение тела, скользящего по наклонной плоскости с трением.',
  },
  {
    id: 'task-limit',
    title: 'Предел без правила Лопиталя',
    discipline: 'math',
    disciplineName: 'Математика',
    complexity: 'Средний',
    timeEstimate: '35 мин',
    status: 'in_progress',
    progressPercent: 50,
    tags: ['Матанализ', 'Пределы'],
    description: 'Вычисли предел и объясни, почему твои преобразования допустимы.',
  },
];

export const recentSessions = [
  {
    id: 'session-binary-search',
    taskId: 'task-binary-search',
    title: 'Бинарный поиск',
    time: 'Сегодня, 14:27',
    discipline: 'cs',
    active: true,
  },
  {
    id: 'session-linked-list',
    taskId: 'task-linked-list',
    title: 'Связный список',
    time: 'Вчера, 18:03',
    discipline: 'cs',
    active: false,
  },
  {
    id: 'session-newton-second',
    taskId: 'task-newton-second',
    title: 'Второй закон Ньютона',
    time: '24 ноя, 16:41',
    discipline: 'physics',
    active: false,
  },
  {
    id: 'session-limit',
    taskId: 'task-limit',
    title: 'Предел без правила Лопиталя',
    time: '22 ноя, 20:15',
    discipline: 'math',
    active: false,
  },
];
