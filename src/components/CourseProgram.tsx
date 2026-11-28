import type { ReactNode } from 'react';
import { ArrowLeft, Check, ChevronRight } from 'lucide-react';

export interface TopicProgressStatus {
  status: 'completed' | 'in_progress' | 'not_started';
  label?: string;
}

interface CourseProgramProps {
  title: string;
  topics: string[];
  topicStatuses?: TopicProgressStatus[];
  description?: string;
  backLabel?: string;
  onBack: () => void;
  onTopic: (index: number) => void;
  pendingTopic?: number | null;
  children?: ReactNode;
}

export function CourseProgram({
  title, topics, topicStatuses, description, backLabel = 'К списку курсов', onBack, onTopic, pendingTopic, children,
}: CourseProgramProps) {
  return (
    <section aria-label="Программа курса" className="mx-auto max-w-4xl space-y-4 sm:space-y-6 [overflow-wrap:anywhere]">
      <button type="button" onClick={onBack} disabled={pendingTopic != null}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-gray-600 hover:text-[#147C2B] disabled:opacity-50 dark:text-gray-300">
        <ArrowLeft size={16} aria-hidden="true" />{backLabel}
      </button>
      <header className="space-y-2">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">{title}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">{description ?? `Программа курса · ${topics.length} задач`}</p>
      </header>
      {topics.length ? (
        <ol className="overflow-hidden rounded-2xl border border-gray-200 bg-white divide-y divide-gray-100 dark:border-gray-700 dark:bg-[#161B22] dark:divide-gray-700">
          {topics.map((topic, index) => {
            const itemStatus = topicStatuses?.[index];
            const isDone = itemStatus?.status === 'completed';
            const isInProgress = itemStatus?.status === 'in_progress';
            return (
              <li key={index}>
                <button type="button" onClick={() => onTopic(index)} disabled={pendingTopic != null}
                  className="flex w-full items-center gap-3 px-3 py-3 sm:gap-4 sm:py-4 text-left hover:bg-[#EAF7EE] disabled:opacity-60 dark:hover:bg-[#183124] sm:px-6">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                    isDone
                      ? 'bg-[#21A038] text-white'
                      : 'bg-[#EAF7EE] text-[#147C2B] dark:bg-[#264833] dark:text-green-200'
                  }`}>
                    {isDone ? <Check size={16} aria-hidden="true" /> : index + 1}
                  </span>
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere] font-semibold">{topic}</span>
                  {pendingTopic === index ? (
                    <span role="status" className="text-sm text-gray-500 dark:text-gray-400">Открываем чат…</span>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      {isDone && (
                        <span className="rounded-full bg-[#EAF7EE] px-2.5 py-0.5 text-xs font-semibold text-[#147C2B] dark:bg-[#183124] dark:text-[#8FE0A5]">
                          Пройдено
                        </span>
                      )}
                      {isInProgress && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                          {itemStatus.label ?? 'В процессе'}
                        </span>
                      )}
                      <ChevronRight size={18} className="shrink-0 text-gray-400" aria-hidden="true" />
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      ) : <p className="text-sm text-gray-500 dark:text-gray-400">В курсе пока нет задач.</p>}
      {children}
    </section>
  );
}
