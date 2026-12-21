import { createContext, useContext } from 'react';

export type NoticeKind = 'success' | 'error' | 'info';

export interface FeedbackContextValue {
  notify: (kind: NoticeKind, message: string) => void;
  dismiss: () => void;
}

export const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error('useFeedback must be used inside FeedbackProvider');
  return context;
}
