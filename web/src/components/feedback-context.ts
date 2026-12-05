import { createContext, useContext } from 'react';
import type { Title } from '../api/types';

export interface Feedback {
  /** Full-screen level-up moment (only when the server says leveledUp). */
  celebrate: (level: number, title: Title) => void;
  /** A short message at the bottom of the screen. */
  toast: (message: string) => void;
}

export const FeedbackContext = createContext<Feedback | null>(null);

export function useFeedback(): Feedback {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside <FeedbackProvider>');
  return ctx;
}
