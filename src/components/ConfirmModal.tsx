import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';

interface ConfirmModalProps {
  isOpen: boolean;
  personName: string;
  titleOverride?: string;
  messageOverride?: string;
  t: TranslationBundle;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  isOpen,
  personName,
  titleOverride,
  messageOverride,
  t,
  isDeleting,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    cancelBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleting, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        aria-describedby="confirm-modal-desc"
        className="w-full max-w-md rounded-xl border border-[#E6E4DD] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] text-[#B91C1C]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2
              id="confirm-modal-title"
              className="text-lg font-semibold text-[#17211B]"
            >
              {titleOverride ?? t.confirmTitle(personName)}
            </h2>
            <p id="confirm-modal-desc" className="text-sm leading-relaxed text-[#445249]">
              {messageOverride ?? t.confirmMessage}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="min-h-[44px] rounded-lg border border-[#D8D5CC] bg-white px-4 py-2 text-sm font-semibold text-[#17211B] hover:bg-[#FAF9F6] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors"
          >
            {t.confirmCancel}
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="min-h-[44px] rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C1C] transition-colors"
          >
            {t.confirmRemove}
          </button>
        </div>
      </div>
    </div>
  );
}
