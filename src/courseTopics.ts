import type { TaskItem } from './types';

/** Additional lessons in each built-in course, in curriculum order. */
export const courseTopics: Record<string, { id: string; title: string }[]> = {
  'task-binary-search': [
    { id: 'task-binary-search-intervals', title: "Границы диапазона" },
    { id: 'task-binary-search-midpoint', title: "Середина диапазона" },
    { id: 'task-binary-search-insertion', title: "Позиция вставки" },
    { id: 'task-binary-search-duplicates', title: "Первое вхождение среди повторов" },
    { id: 'task-binary-search-upper-bound', title: "Первая позиция после повторов" },
    { id: 'task-binary-search-frequency', title: "Подсчёт вхождений" },
    { id: 'task-binary-search-halving', title: "Число делений пополам" },
  ],
  'task-limit': [
    { id: 'task-limit-direct', title: "Предел непрерывной функции" },
    { id: 'task-limit-rationalize', title: "Домножение на сопряжённое" },
    { id: 'task-limit-infinity', title: "Предел рациональной функции на бесконечности" },
    { id: 'task-limit-continuity', title: "Непрерывность кусочной функции" },
    { id: 'task-limit-left-limit', title: "Односторонний предел" },
    { id: 'task-limit-derivative', title: "Производная многочлена" },
    { id: 'task-limit-tangent', title: "Коэффициент наклона касательной" },
  ],
  'task-newton-second': [
    { id: 'task-newton-second-same-direction', title: "Силы в одном направлении" },
    { id: 'task-newton-second-mass', title: "Масса по ускорению" },
    { id: 'task-newton-second-friction', title: "Сила трения" },
    { id: 'task-newton-second-equilibrium', title: "Равновесие" },
    { id: 'task-newton-second-weight', title: "Сила тяжести" },
    { id: 'task-newton-second-velocity', title: "Скорость при постоянном ускорении" },
    { id: 'task-newton-second-momentum', title: "Импульс тела" },
  ],
  'task-quicksort': [
    { id: 'task-quicksort-pivot', title: "Выбор опорного элемента" },
    { id: 'task-quicksort-partition-right', title: "Правая часть разбиения" },
    { id: 'task-quicksort-equal-pivot', title: "Элементы, равные опорному" },
    { id: 'task-quicksort-bucket-size', title: "Размеры частей после разбиения" },
    { id: 'task-quicksort-base-case', title: "Базовый случай рекурсии" },
    { id: 'task-quicksort-balanced', title: "Сбалансированная рекурсия" },
    { id: 'task-quicksort-worst-case', title: "Несбалансированная рекурсия" },
  ],
  'task-linked-list': [
    { id: 'task-linked-list-traversal', title: "Обход цепочки" },
    { id: 'task-linked-list-head', title: "Вставка в начало списка" },
    { id: 'task-linked-list-delete', title: "Удаление узлов" },
    { id: 'task-linked-list-concat', title: "Соединение списков" },
    { id: 'task-linked-list-cycle', title: "Распознавание цикла" },
    { id: 'task-linked-list-doubly', title: "Двусвязный список" },
    { id: 'task-linked-list-reverse', title: "Разворот списка" },
  ],
  'task-integration': [
    { id: 'task-integration-constant', title: "Интеграл постоянной функции" },
    { id: 'task-integration-linearity', title: "Линейность интеграла" },
    { id: 'task-integration-split', title: "Разбиение отрезка" },
    { id: 'task-integration-oriented', title: "Ориентация пределов интегрирования" },
    { id: 'task-integration-symmetry', title: "Интеграл нечётной функции" },
    { id: 'task-integration-substitution', title: "Замена переменной" },
    { id: 'task-integration-parts', title: "Интегрирование по частям" },
  ],
};

export function expandCourseTask(task: TaskItem): TaskItem[] {
  const additional = (courseTopics[task.id] ?? []).map(({ id, title }) => ({
    ...task,
    id,
    title,
    status: 'not_started' as const,
    progressPercent: 0,
  }));
  return [task, ...additional];
}
