export type NavPage =
  | 'home'
  | 'ai-recommendations'
  | 'discover'
  | 'library'
  | 'tracking'
  | 'goals'
  | 'notes'
  | 'ai-assistant'
  | 'settings';

export type BookStatus = 'reading' | 'want_to_read' | 'completed';

export interface User {
  id: string;
  name: string;
  firstName: string;
  age: number;
  grade: string;
  avatarUrl: string;
  favoriteGenres: string[];
  favoriteAuthors: string[];
  reminderTime: string;
  remindersEnabled: boolean;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  genre: string;
  totalPages: number;
  currentPage: number;
  status?: BookStatus;
  coverUrl?: string;
  coverTone: 'indigo' | 'purple' | 'navy' | 'emerald' | 'amber';
  description: string;
  year?: number;
  rating?: number;
  aiReason?: string;
  difficulty?: string;
  readingDuration?: string;
  recommendationMessage?: string;
  inLibrary: boolean;
  isFeaturedRecommendation?: boolean;
  isDemoData?: boolean;
  addedAt: string;
  completedDate?: string;
}

export interface ReadingActivity {
  id: string;
  bookId: string;
  bookTitle: string;
  date: string; // YYYY-MM-DD
  pagesRead: number;
  minutesRead: number;
  note?: string;
  isDemoData?: boolean;
}

export interface ReadingGoal {
  dailyPageGoal: number;
  weeklyPageGoal: number;
  monthlyBookGoal: number;
}

export interface BookNote {
  id: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  content: string;
  quotation?: string;
  rating?: number;
  pageNumber?: number;
  createdAt: string;
  updatedAt?: string;
  isDemoData?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export interface AIRecommendationItem {
  id: string;
  title: string;
  author: string;
  genre: string;
  description: string;
  reason: string;
  difficulty: string;
  readingDuration: string;
  recommendationMessage: string;
  estimatedPages: number;
  coverTone: Book['coverTone'];
}

export interface AppState {
  version: number;
  user: User;
  books: Book[];
  activities: ReadingActivity[];
  goals: ReadingGoal;
  notes: BookNote[];
  chatMessages: ChatMessage[];
  lastGeneratedRecommendations: AIRecommendationItem[];
}
