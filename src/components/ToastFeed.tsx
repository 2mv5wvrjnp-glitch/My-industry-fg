import React from 'react';
import { Navigation } from 'lucide-react';
import { ToastFocusTarget, ToastNotification } from '../types/game';

interface ToastFeedProps {
  toasts: ToastNotification[];
  onDismiss: (id: string) => void;
  onFocusTarget?: (target: ToastFocusTarget) => void;
}

export const ToastFeed: React.FC<ToastFeedProps> = ({
  toasts,
  onDismiss,
  onFocusTarget,
}) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-24 left-3 z-20 flex flex-col gap-2 w-[min(340px,calc(100vw-24px))] pointer-events-none">
      {toasts.map((t) => {
        const ringColor =
          t.type === 'success'
            ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
            : t.type === 'danger'
              ? 'border-rose-400 bg-rose-50 text-rose-950'
              : t.type === 'warning'
                ? 'border-amber-400 bg-amber-50 text-amber-950'
                : 'border-slate-300 bg-white text-slate-900';

        return (
          <div
            key={t.id}
            onClick={() => {
              if (t.focusTarget && onFocusTarget) {
                onFocusTarget(t.focusTarget);
              }
              onDismiss(t.id);
            }}
            className={`card-chunky pointer-events-auto rounded-2xl px-3.5 py-2.5 cursor-pointer transition-transform active:scale-95 ${ringColor}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-extrabold">{t.title}</div>
              {t.focusTarget && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-bold shrink-0">
                  <Navigation className="w-2.5 h-2.5" />
                  Vedi
                </span>
              )}
            </div>
            <div className="text-xs opacity-85 mt-0.5 leading-snug">{t.message}</div>
          </div>
        );
      })}
    </div>
  );
};
