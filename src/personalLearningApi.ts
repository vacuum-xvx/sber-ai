import { throwApiError } from './api';

export type Subject = 'math' | 'physics' | 'cs';

export interface Course {
  id: string;
  subject: Subject;
  title: string;
  topics: string[];
  revision: number;
}

export interface TopicSummary {
  status: 'active' | 'completed';
  id: string;
  subject: Subject;
  title: string;
  course_id: string | null;
}

export interface TopicDialogue extends TopicSummary {
  revision: number;
  messages: { role: 'student' | 'tutor'; text: string }[];
}

export interface CourseTopic {
  course_id: string;
  index: number;
  revision: number;
}

const fileTypes: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

export const materialAccept = '.pdf,.docx,.txt,.jpg,.jpeg,.png';

export async function encodeMaterial(file: File | null) {
  if (!file) return null;
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const contentType = Object.prototype.hasOwnProperty.call(fileTypes, extension)
    ? fileTypes[extension]
    : undefined;
  if (!contentType || !file.size || file.size > 10 * 1024 * 1024) {
    throw new Error('Выбери PDF, DOCX, TXT, JPEG или PNG размером до 10 МБ.');
  }
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось открыть файл.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return { content_type: contentType, data };
}

async function request<T>(path: string, payload?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method: payload ? 'POST' : 'GET',
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    signal,
  });
  if (!response.ok) await throwApiError(response);
  return response.status === 204 ? undefined as T : response.json();
}

export const learningApi = {
  account: (signal: AbortSignal) => request<{ provider: 'sber' | 'telegram' }>('auth/me', undefined, signal),
  logout: () => request<void>('auth/logout', {}),
  courses: (subject: Subject, signal?: AbortSignal) =>
    request<Course[]>(`courses?subject=${subject}`, undefined, signal),
  createCourse: async (subject: Subject, title: string, file: File | null) =>
    request<Course>('courses', { subject, title, material: await encodeMaterial(file) }),
  savePlan: (course: Course, topics: string[]) =>
    request<Course>(`courses/${course.id}/plan`, { revision: course.revision, topics }),
  draftPlan: async (course: Course, goal: string, file: File | null) =>
    request<{ topics: string[] }>('courses/plan-drafts', {
      subject: course.subject, title: course.title, goal, material: await encodeMaterial(file),
    }),
  dialogues: (subject: Subject, signal?: AbortSignal) =>
    request<TopicSummary[]>(`topic-dialogues?subject=${subject}`, undefined, signal),
  dialogue: (id: string) => request<TopicDialogue>(`topic-dialogues/${id}`),
  start: async (subject: Subject, title: string, file: File | null, topic: CourseTopic | null, key: string) =>
    request<TopicDialogue>('topic-dialogues', {
      subject,
      title: title.trim() || null,
      material: await encodeMaterial(file),
      course_topic: topic,
      client_request_id: key,
    }),
  send: (dialogue: TopicDialogue, text: string, key: string) =>
    request<TopicDialogue>(`topic-dialogues/${dialogue.id}/messages`, {
      text, revision: dialogue.revision, client_request_id: key,
    }),
};
