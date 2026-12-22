import { AppState } from '../types';
import { createDemoState } from '../data/initialData';

export const STORAGE_KEY = 'bookmate_ai_state_v2';

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDemoState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.user ||
      !Array.isArray(parsed.books) ||
      !Array.isArray(parsed.activities) ||
      !parsed.goals
    ) {
      return createDemoState();
    }

    const fallback = createDemoState();
    return {
      version: 2,
      user: { ...fallback.user, ...parsed.user },
      books: parsed.books,
      activities: parsed.activities,
      goals: { ...fallback.goals, ...parsed.goals },
      notes: Array.isArray(parsed.notes) ? parsed.notes : fallback.notes,
      chatMessages:
        Array.isArray(parsed.chatMessages) && parsed.chatMessages.length > 0
          ? parsed.chatMessages
          : fallback.chatMessages,
      lastGeneratedRecommendations: Array.isArray(parsed.lastGeneratedRecommendations)
        ? parsed.lastGeneratedRecommendations
        : [],
    };
  } catch {
    return createDemoState();
  }
}

export function saveAppState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetToDemoState(): AppState {
  const demo = createDemoState();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
  } catch {
    // Ignore quota errors
  }
  return demo;
}

export function clearDemoItems(current: AppState): AppState {
  const cleaned: AppState = {
    ...current,
    books: current.books.filter((b) => !b.isDemoData),
    activities: current.activities.filter((a) => !a.isDemoData),
    notes: current.notes.filter((n) => !n.isDemoData),
  };
  saveAppState(cleaned);
  return cleaned;
}
