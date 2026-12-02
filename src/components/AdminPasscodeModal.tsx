import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldAlert, X } from 'lucide-react';
import {
  AdminAuthError,
  fetchAdminStatus,
  loginAdminPasscode,
  type AdminAuthSession,
} from '../services/admin.ts';

interface AdminPasscodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (session: AdminAuthSession) => void;
}

export function AdminPasscodeModal({
  isOpen,
  onClose,
  onAuthenticated,
}: AdminPasscodeModalProps) {
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isConfigured, setIsConfigured] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    setPasscode('');
    setShowPasscode(false);
    setError(null);
    setIsLoadingStatus(true);

    void fetchAdminStatus()
      .then((status) => {
        if (!active) return;
        setIsConfigured(status.configured);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof AdminAuthError
            ? err.message
            : 'Unable to reach admin verification service.',
        );
      })
      .finally(() => {
        if (!active) return;
        setIsLoadingStatus(false);
        window.setTimeout(() => {
          inputRef.current?.focus();
        }, 40);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isConfigured) return;
    setError(null);

    const trimmed = passcode.trim();
    if (!trimmed) {
      setError('Please enter your admin passcode.');
      inputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await loginAdminPasscode(trimmed);
      onAuthenticated(session);
      onClose();
    } catch (err) {
      setError(
        err instanceof AdminAuthError
          ? err.message
          : 'Could not verify admin passcode. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-passcode-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-6 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[#E6E4DD] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#C5DEC9] bg-[#F2F7F4] text-[#154D32]">
              {isConfigured ? (
                <Lock className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="admin-passcode-title"
                className="text-lg font-semibold text-[#17211B]"
              >
                {isLoadingStatus
                  ? 'Admin Access'
                  : isConfigured
                  ? 'Owner Admin Passcode'
                  : 'Admin Access Locked'}
              </h2>
              <p className="text-xs text-[#5A685F]">
                Confirm who is coming, view phone numbers, and block non-members.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close admin dialog"
            className="rounded-lg p-1.5 text-[#5A685F] hover:bg-[#F2F0EA] hover:text-[#17211B] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {isLoadingStatus ? (
          <div className="py-8 text-center text-sm text-[#5A685F]">
            Checking admin access...
          </div>
        ) : !isConfigured ? (
          <div className="mt-5 space-y-4">
            <p className="rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 py-3 text-xs leading-relaxed text-[#445249]">
              Only the project owner can access admin controls. Creating new admin passcodes from the public page is disabled. Set{' '}
              <span className="font-mono font-semibold text-[#17211B]">ADMIN_PASSCODE</span> in your project environment settings to unlock.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-lg border border-[#D8D5CC] bg-white px-4 py-2 text-sm font-semibold text-[#17211B] hover:border-[#154D32] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <p className="rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 py-2.5 text-xs leading-relaxed text-[#445249]">
              Restricted to the single organizer passcode. No additional admin accounts or passcodes can be created from the app.
            </p>

            <div>
              <label
                htmlFor="admin-passcode-input"
                className="mb-1.5 block text-sm font-semibold text-[#17211B]"
              >
                Admin Passcode
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A685F]"
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  id="admin-passcode-input"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter owner admin passcode"
                  className="min-h-[44px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] ps-9 pe-10 py-2.5 text-base text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-[#154D32]"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#5A685F] hover:text-[#17211B] cursor-pointer"
                >
                  {showPasscode ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="min-h-[42px] rounded-lg border border-[#D8D5CC] bg-white px-4 py-2 text-sm font-semibold text-[#17211B] hover:border-[#154D32] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[42px] rounded-lg bg-[#154D32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0F3824] disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Verifying...' : 'Unlock Admin'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
