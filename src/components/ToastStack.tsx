import { X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'success' | 'error' | 'warning';
}

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-5 end-5 z-50 flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const colors =
          toast.variant === 'error'
            ? 'border-[#991B1B] bg-[#B91C1C] text-white'
            : toast.variant === 'warning'
            ? 'border-[#92400E] bg-[#B45309] text-white'
            : 'border-[#0F3824] bg-[#154D32] text-white';

        return (
          <div
            key={toast.id}
            role={toast.variant === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${colors}`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/85 hover:bg-white/15 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
