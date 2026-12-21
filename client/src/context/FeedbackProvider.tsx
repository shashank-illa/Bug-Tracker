import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Check, Info, X } from 'lucide-react';
import { FeedbackContext, type NoticeKind } from './FeedbackContext';

interface Notice {
  id: number;
  kind: NoticeKind;
  message: string;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const notify = useCallback((kind: NoticeKind, message: string) => {
    setNotice({ id: Date.now(), kind, message });
  }, []);
  const dismiss = useCallback(() => setNotice(null), []);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(dismiss, 5000);
    return () => window.clearTimeout(timeout);
  }, [notice, dismiss]);

  return (
    <FeedbackContext.Provider value={{ notify, dismiss }}>
      {notice && (
        <div className="notice-host" aria-live={notice.kind === 'error' ? 'assertive' : 'polite'}>
          <div
            key={notice.id}
            className="inline-notice"
            data-kind={notice.kind}
            role={notice.kind === 'error' ? 'alert' : 'status'}
            data-testid="global-notice"
            data-timeout-ms="5000"
          >
            <span aria-hidden="true">
              {notice.kind === 'success' ? <Check size={17} /> : <Info size={17} />}
            </span>
            <div className="notice-copy">
              <strong>{notice.kind === 'success' ? 'Done' : notice.kind === 'error' ? 'Needs attention' : 'Notice'}</strong>
              {notice.message}
            </div>
            <button type="button" className="notice-dismiss" onClick={dismiss} aria-label="Dismiss message">
              <X size={15} />
            </button>
          </div>
        </div>
      )}
      {children}
    </FeedbackContext.Provider>
  );
}
