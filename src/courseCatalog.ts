export const defaultCourses = [
  {
    id: 'task-binary-search',
    title: 'Бинарный поиск',
    subtopic: 'Бинарный поиск и деление пополам',
    discipline: 'cs',
    disciplineName: 'Информатика',
    progressPercent: 65,
    pace: 'В своем темпе',
    status: 'in_progress',
    isOlympiad: true,
  },
  {
    id: 'task-limit',
    title: 'Предел без правила Лопиталя',
    subtopic: 'Вычисление предела функции',
    discipline: 'math',
    disciplineName: 'Математика',
    progressPercent: 40,
    pace: 'До 30 июня в 23:59',
    status: 'in_progress',
    isOlympiad: false,
  },
  {
    id: 'task-newton-incline',
    title: 'Второй закон Ньютона',
    subtopic: 'Наклонная плоскость и сила трения',
    discipline: 'physics',
    disciplineName: 'Физика',
    progressPercent: 0,
    pace: 'В своем темпе',
    status: 'not_started',
    isOlympiad: false,
  },
];


export function catalogSessionStorageKey(topicId: string): string {
  return topicId === 'task-binary-search' ? 'aporia_session_id' : `aporia_session_id:${topicId}`;
}
