export function readNavigation<T>(key: string): T | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

export function saveNavigation<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Navigation still works when browser storage is unavailable.
  }
}

export const libraryViewNavigationKey = 'aporia.library-view.v1';

export function personalLearningNavigationKey(subject: string, courseId?: string): string {
  return `aporia.personal-learning:${subject}:${courseId ?? 'library'}`;
}
