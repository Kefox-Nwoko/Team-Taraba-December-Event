import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarCheck,
  CalendarX,
  Check,
  CheckCircle2,
  Copy,
  LogOut,
  MapPin,
  Phone,
  PhoneCall,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  validateRsvpInput,
  type RsvpEntry,
  type RsvpStats,
  type RsvpStatus,
} from '../../shared/rsvp.ts';
import { GRADUATION_CLASSES, UNITY_SCHOOL_GROUPS } from '../../shared/schools.ts';
import type { TranslationBundle } from '../i18n/translations.ts';
import { normalizePhoneNumber } from '../../shared/members.ts';
import {
  checkPhoneBlockStatus,
  type GuestProfile,
} from '../services/members.ts';

type RsvpFilter = 'coming' | 'not_coming' | 'all';

interface RsvpListPageProps {
  t: TranslationBundle;
  rsvps: RsvpEntry[];
  rsvpStats: RsvpStats;
  ownRsvp: RsvpEntry | null;
  isLoading: boolean;
  clientId: string;
  guestProfile: GuestProfile;
  isAdmin: boolean;
  rsvpContacts?: Record<string, string>;
  isSigningIn: boolean;
  authError: string | null;
  onClearAuthError: () => void;
  numberFormat: Intl.NumberFormat;
  dateFormat: Intl.DateTimeFormat;
  onVerifyWhatsApp: (
    phone: string,
    profile?: { displayName?: string; school?: string; graduationClass?: string },
  ) => Promise<boolean>;
  onSignOut: () => void;
  onSaveRsvp: (payload: {
    fullName: string;
    school: string;
    graduationClass: string;
    whatsappNumber?: string;
    attendingStatus: RsvpStatus;
    notes: string;
  }) => Promise<boolean>;
  onRequestRemoveRsvp: (entry: RsvpEntry) => void;
  onCopyRsvpWhatsApp: () => void;
  onBackToPotluck: () => void;
}

export function RsvpListPage({
  t,
  rsvps,
  rsvpStats,
  ownRsvp,
  isLoading,
  clientId,
  guestProfile,
  isAdmin,
  rsvpContacts,
  isSigningIn,
  authError,
  onClearAuthError,
  numberFormat,
  dateFormat,
  onVerifyWhatsApp,
  onSignOut,
  onSaveRsvp,
  onRequestRemoveRsvp,
  onCopyRsvpWhatsApp,
  onBackToPotluck,
}: RsvpListPageProps) {
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [filter, setFilter] = useState<RsvpFilter>('coming');
  const [searchQuery, setSearchQuery] = useState('');
  const [fullName, setFullName] = useState('');
  const [school, setSchool] = useState('');
  const [graduationClass, setGraduationClass] = useState('');
  const [attendingStatus, setAttendingStatus] = useState<RsvpStatus>('coming');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const hasSavedGuest = Boolean(guestProfile.phoneNumber);

  useEffect(() => {
    if (ownRsvp) {
      setFullName(ownRsvp.fullName);
      if (ownRsvp.school) setSchool(ownRsvp.school);
      if (ownRsvp.graduationClass) setGraduationClass(ownRsvp.graduationClass);
      setAttendingStatus(ownRsvp.attendingStatus);
      setNotes(ownRsvp.notes);
    } else {
      if (guestProfile.displayName && !fullName) {
        setFullName(guestProfile.displayName);
      }
      if (guestProfile.school && !school) {
        setSchool(guestProfile.school);
      }
      if (guestProfile.graduationClass && !graduationClass) {
        setGraduationClass(guestProfile.graduationClass);
      }
    }
    if (guestProfile.phoneNumber && !whatsappNumber) {
      setWhatsappNumber(guestProfile.phoneNumber);
    }
  }, [ownRsvp, guestProfile, fullName, school, graduationClass, whatsappNumber]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = useMemo(() => {
    return rsvps.filter((entry) => {
      if (filter === 'coming' && entry.attendingStatus !== 'coming') return false;
      if (filter === 'not_coming' && entry.attendingStatus !== 'not_coming') return false;
      if (!normalizedQuery) return true;
      return (
        entry.fullName.toLowerCase().includes(normalizedQuery) ||
        (entry.school ?? '').toLowerCase().includes(normalizedQuery) ||
        (entry.graduationClass ?? '').toLowerCase().includes(normalizedQuery) ||
        entry.notes.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [rsvps, filter, normalizedQuery]);

  const runPhoneBlockCheck = async (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      setPhoneError(t.authMemberErrorInvalidPhone);
      return;
    }

    try {
      const res = await checkPhoneBlockStatus(trimmed);
      if (res.status === 'allowed') {
        setPhoneError(null);
        if (res.displayName && !fullName.trim()) {
          setFullName(res.displayName);
        }
      } else if (res.status === 'blocked') {
        setPhoneError(t.authMemberErrorBlocked);
      } else {
        setPhoneError(t.authMemberErrorInvalidPhone);
      }
    } catch {
      setPhoneError(null);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const effectivePhone = whatsappNumber.trim() || guestProfile.phoneNumber || '';
    if (!normalizePhoneNumber(effectivePhone)) {
      setPhoneError(t.authMemberErrorInvalidPhone);
    }

    const validation = validateRsvpInput({
      fullName,
      school,
      graduationClass,
      attendingStatus,
      notes,
    });
    if (!validation.valid) {
      if (validation.errors.includes('fullNameRequired')) {
        setFormError(t.errors.fullNameRequired);
      } else if (validation.errors.includes('fullNameTooLong')) {
        setFormError(t.errors.fullNameTooLong);
      } else if (validation.errors.includes('schoolRequired')) {
        setFormError(t.errors.schoolRequired);
      } else if (validation.errors.includes('schoolInvalid')) {
        setFormError(t.errors.schoolInvalid);
      } else if (validation.errors.includes('graduationClassRequired')) {
        setFormError(t.errors.graduationClassRequired);
      } else if (validation.errors.includes('graduationClassInvalid')) {
        setFormError(t.errors.graduationClassInvalid);
      } else {
        setFormError(t.errors.notesTooLong);
      }
      return;
    }

    const verified = await onVerifyWhatsApp(effectivePhone, {
      displayName: fullName.trim(),
      school: school.trim(),
      graduationClass: graduationClass.trim(),
    });
    if (!verified) {
      document.getElementById('rsvp-whatsapp-number')?.focus();
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      await onSaveRsvp({
        fullName: fullName.trim(),
        school: school.trim(),
        graduationClass: graduationClass.trim(),
        whatsappNumber: effectivePhone,
        attendingStatus,
        notes: notes.trim(),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const signedInDisplayLabel = isAdmin
    ? t.organizerVerifiedBadge
    : guestProfile.displayName ||
      guestProfile.maskedPhone ||
      t.authVerifiedMemberBadge;

  const combinedPhoneError = phoneError || authError;

  return (
    <div className="flex-1">
      {/* RSVP Header Band */}
      <section
        aria-labelledby="rsvp-page-heading"
        className="border-b border-[#E6E4DD] bg-white"
      >
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToPotluck}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] px-4 py-2 text-sm font-semibold text-[#17211B] hover:border-[#154D32] hover:bg-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.backToPotluckButton}</span>
            </button>

            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#C5DEC9] bg-[#F2F7F4] px-3 py-1.5 text-xs font-semibold text-[#154D32]">
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t.rsvpOpenForAllNote}</span>
            </span>
          </div>

          <div className="space-y-2.5 text-center sm:text-left">
            <h1
              id="rsvp-page-heading"
              className="font-display text-[28px] leading-[1.15] font-semibold tracking-tight text-[#17211B] sm:text-[34px]"
            >
              {t.rsvpPageHeading}
            </h1>
            <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-3.5 sm:gap-y-1">
              <p className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#154D32] sm:text-base">
                <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.eventDateValue}</span>
              </p>
              <span className="hidden sm:inline text-[#C9C5BA]" aria-hidden="true">
                ·
              </span>
              <p className="inline-flex items-start sm:items-center gap-1.5 text-xs font-medium text-[#445249] sm:text-sm">
                <MapPin className="mt-0.5 sm:mt-0 h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
                <span>{t.eventVenueShort}</span>
              </p>
            </div>
            <p className="text-base leading-relaxed text-[#445249]">
              {t.rsvpPageSubheading}
            </p>
          </div>

          {/* Summary Stat Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#C5DEC9] bg-[#F2F7F4] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#154D32]">
                  {t.rsvpComingStatLabel}
                </span>
                <CalendarCheck className="h-4 w-4 text-[#154D32]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#154D32]">
                {numberFormat.format(rsvpStats.comingCount)}
              </p>
            </div>

            <div className="rounded-xl border border-[#F3D799] bg-[#FFFBEB] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#92400E]">
                  {t.rsvpNotComingStatLabel}
                </span>
                <CalendarX className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#92400E]">
                {numberFormat.format(rsvpStats.notComingCount)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E6E4DD] bg-[#FAF9F6] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[#17211B]">
                  {t.rsvpTotalStatLabel}
                </span>
                <Users className="h-4 w-4 text-[#4F5E55]" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#17211B]">
                {numberFormat.format(rsvpStats.totalCount)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main id="main-content" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Quick RSVP Form Card */}
          <section
            aria-labelledby="quick-rsvp-heading"
            className="lg:col-span-5 rounded-xl border border-[#E6E4DD] bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="border-b border-[#EFECE6] pb-3.5">
              <h2 id="quick-rsvp-heading" className="text-lg font-semibold text-[#17211B]">
                {t.rsvpQuickCardTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#5A685F]">
                {t.rsvpQuickCardSubtitle}
              </p>
            </div>

            {(hasSavedGuest || isAdmin) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D4E3D9] bg-[#F2F7F4] px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-[#154D32]">
                  {isAdmin ? (
                    <ShieldCheck
                      className="h-3.5 w-3.5 shrink-0 text-[#154D32]"
                      aria-label={t.organizerVerifiedBadge}
                    />
                  ) : (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-[#154D32]"
                      aria-label={t.authVerifiedMemberBadge}
                    />
                  )}
                  <span className="truncate">{t.authSignedInAs(signedInDisplayLabel)}</span>
                </div>
                {hasSavedGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      onSignOut();
                      setFullName('');
                      setSchool('');
                      setGraduationClass('');
                      setWhatsappNumber('');
                      setPhoneError(null);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#C5DEC9] bg-white px-2.5 py-1 text-xs font-semibold text-[#17211B] hover:border-[#154D32] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.authSignOut}</span>
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="rsvp-whatsapp-number"
                  className="mb-1.5 block text-sm font-semibold text-[#17211B]"
                >
                  {t.whatsappLabel}{' '}
                  <span className="text-[#B91C1C]" aria-hidden="true">
                    {t.requiredMark}
                  </span>
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A685F]"
                    aria-hidden="true"
                  />
                  <input
                    id="rsvp-whatsapp-number"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => {
                      setWhatsappNumber(e.target.value);
                      setPhoneError(null);
                      if (authError) onClearAuthError();
                    }}
                    onBlur={() => {
                      if (whatsappNumber.trim()) {
                        void runPhoneBlockCheck(whatsappNumber);
                      }
                    }}
                    placeholder={t.whatsappPlaceholder}
                    className={`min-h-[44px] w-full rounded-lg border bg-[#FAF9F6] ps-9 pe-3.5 py-2.5 text-base text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] ${
                      combinedPhoneError ? 'border-[#B91C1C]' : 'border-[#D8D5CC]'
                    }`}
                  />
                </div>
                {combinedPhoneError ? (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                    {combinedPhoneError}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-[#5A685F]">{t.rsvpSignInPrompt}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="rsvp-full-name"
                  className="mb-1.5 block text-sm font-semibold text-[#17211B]"
                >
                  {t.fullNameLabel}{' '}
                  <span className="text-[#B91C1C]" aria-hidden="true">
                    {t.requiredMark}
                  </span>
                </label>
                <input
                  id="rsvp-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={t.fullNamePlaceholder}
                  className="min-h-[44px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] px-3.5 py-2.5 text-base text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="rsvp-unity-school"
                    className="mb-1.5 block text-sm font-semibold text-[#17211B]"
                  >
                    {t.schoolLabel}{' '}
                    <span className="text-[#B91C1C]" aria-hidden="true">
                      {t.requiredMark}
                    </span>
                  </label>
                  <select
                    id="rsvp-unity-school"
                    required
                    value={school}
                    onChange={(e) => {
                      setSchool(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="min-h-[44px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#17211B] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32]"
                  >
                    <option value="">{t.schoolPlaceholder}</option>
                    {UNITY_SCHOOL_GROUPS.map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.schools.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rsvp-graduation-class"
                    className="mb-1.5 block text-sm font-semibold text-[#17211B]"
                  >
                    {t.graduationClassLabel}{' '}
                    <span className="text-[#B91C1C]" aria-hidden="true">
                      {t.requiredMark}
                    </span>
                  </label>
                  <select
                    id="rsvp-graduation-class"
                    required
                    value={graduationClass}
                    onChange={(e) => {
                      setGraduationClass(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="min-h-[44px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#17211B] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32]"
                  >
                    <option value="">{t.graduationClassPlaceholder}</option>
                    {GRADUATION_CLASSES.map((year) => (
                      <option key={year} value={year}>
                        Class of {year}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                  {formError}
                </p>
              )}

              <fieldset className="space-y-2.5">
                <legend className="text-sm font-semibold text-[#17211B]">
                  {t.rsvpAttendanceLabel}
                </legend>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label
                    className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-lg border p-3 transition-colors ${
                      attendingStatus === 'coming'
                        ? 'border-[#154D32] bg-[#F2F7F4]'
                        : 'border-[#D8D5CC] bg-white hover:border-[#154D32]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="quickRsvpStatus"
                      value="coming"
                      checked={attendingStatus === 'coming'}
                      onChange={() => setAttendingStatus('coming')}
                      className="h-4 w-4 shrink-0 accent-[#154D32]"
                    />
                    <CalendarCheck className="h-4 w-4 shrink-0 text-[#154D32]" aria-hidden="true" />
                    <span className="text-xs font-semibold text-[#17211B]">
                      {t.rsvpComingTitle}
                    </span>
                  </label>

                  <label
                    className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-lg border p-3 transition-colors ${
                      attendingStatus === 'not_coming'
                        ? 'border-[#B45309] bg-[#FFFBEB]'
                        : 'border-[#D8D5CC] bg-white hover:border-[#B45309]/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="quickRsvpStatus"
                      value="not_coming"
                      checked={attendingStatus === 'not_coming'}
                      onChange={() => setAttendingStatus('not_coming')}
                      className="h-4 w-4 shrink-0 accent-[#B45309]"
                    />
                    <CalendarX className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                    <span className="text-xs font-semibold text-[#17211B]">
                      {t.rsvpNotComingTitle}
                    </span>
                  </label>
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="rsvp-notes"
                  className="mb-1.5 block text-sm font-semibold text-[#17211B]"
                >
                  {t.notesLabel}{' '}
                  <span className="text-xs font-normal text-[#5A685F]">({t.notesOptional})</span>
                </label>
                <textarea
                  id="rsvp-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.rsvpNotesPlaceholder}
                  className="w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32]"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving || isSigningIn}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#154D32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F3824] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isSigningIn
                    ? t.authVerifying
                    : ownRsvp
                    ? t.rsvpUpdateButton
                    : t.rsvpSaveButton}
                </span>
              </button>
            </form>
          </section>

          {/* Open RSVP List Directory */}
          <section
            aria-labelledby="rsvp-directory-heading"
            className="lg:col-span-7 rounded-xl border border-[#E6E4DD] bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col gap-3 border-b border-[#EFECE6] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="rsvp-directory-heading" className="text-lg font-semibold text-[#17211B]">
                  {filter === 'coming'
                    ? `${t.rsvpFilterComing} (${numberFormat.format(rsvpStats.comingCount)})`
                    : filter === 'not_coming'
                    ? `${t.rsvpFilterNotComing} (${numberFormat.format(rsvpStats.notComingCount)})`
                    : `${t.rsvpFilterAll} (${numberFormat.format(rsvpStats.totalCount)})`}
                </h2>
                <p className="text-xs text-[#5A685F]">{t.rosterSubheading}</p>
              </div>

              <button
                type="button"
                onClick={onCopyRsvpWhatsApp}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#154D32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3824] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors"
              >
                <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.rsvpCopyWhatsApp}</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <label htmlFor="rsvp-search" className="sr-only">
                  {t.rsvpSearchPlaceholder}
                </label>
                <Search
                  className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7970]"
                  aria-hidden="true"
                />
                <input
                  id="rsvp-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.rsvpSearchPlaceholder}
                  className="min-h-[44px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] ps-10 pe-3.5 py-2 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32]"
                />
              </div>

              <div
                role="group"
                aria-label="Filter RSVP list"
                className="grid grid-cols-3 gap-1 rounded-lg bg-[#F2F0EA] p-1"
              >
                {(
                  [
                    { key: 'coming', label: `${t.rsvpFilterComing} (${numberFormat.format(rsvpStats.comingCount)})` },
                    { key: 'not_coming', label: `${t.rsvpFilterNotComing} (${numberFormat.format(rsvpStats.notComingCount)})` },
                    { key: 'all', label: `${t.rsvpFilterAll} (${numberFormat.format(rsvpStats.totalCount)})` },
                  ] as const
                ).map((item) => {
                  const active = filter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilter(item.key)}
                      className={`min-h-[40px] rounded-md px-2 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#154D32] ${
                        active
                          ? 'bg-white text-[#17211B] shadow-2xs'
                          : 'text-[#4F5E55] hover:text-[#17211B]'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-3 py-2" aria-busy="true" aria-label={t.rsvpLoadingText}>
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-16 animate-pulse rounded-lg border border-[#E6E4DD] bg-[#FAF9F6]"
                  />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#D8D5CC] bg-[#FAF9F6] p-6 text-center space-y-3">
                <p className="text-sm text-[#4F5E55]">
                  {normalizedQuery
                    ? t.rsvpEmptySearch
                    : filter === 'not_coming'
                    ? t.rsvpEmptyNotComing
                    : t.rsvpEmptyComing}
                </p>
                {normalizedQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="min-h-[44px] rounded-lg border border-[#D8D5CC] bg-white px-4 py-2 text-xs font-semibold text-[#17211B] hover:border-[#154D32] cursor-pointer"
                  >
                    {t.clearSearch}
                  </button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-[#EFECE6]">
                {filtered.map((entry, index) => {
                  const isComing = entry.attendingStatus === 'coming';
                  const isOwner = Boolean(clientId && entry.authorUid === clientId);
                  const canRemove = isOwner || isAdmin;
                  const adminPhone = isAdmin ? rsvpContacts?.[entry.id] : undefined;

                  return (
                    <li
                      key={entry.id}
                      className="flex items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold tabular-nums text-[#6B7970]">
                            #{numberFormat.format(index + 1)}
                          </span>
                          <p className="text-sm font-semibold text-[#17211B]">
                            {entry.fullName}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                              isComing
                                ? 'border-[#C5DEC9] bg-[#EBF5EE] text-[#154D32]'
                                : 'border-[#F3D799] bg-[#FFFBEB] text-[#92400E]'
                            }`}
                          >
                            {isComing ? (
                              <CalendarCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : (
                              <CalendarX className="h-3 w-3 shrink-0" aria-hidden="true" />
                            )}
                            <span>{isComing ? t.rsvpComingBadge : t.rsvpNotComingBadge}</span>
                          </span>
                          {isOwner && (
                            <span className="inline-block rounded-md border border-[#D4E3D9] bg-[#F2F7F4] px-2 py-0.5 text-[11px] font-semibold text-[#154D32]">
                              {t.yourEntryBadge}
                            </span>
                          )}
                        </div>

                        {(entry.school || entry.graduationClass) && (
                          <p className="text-xs font-medium text-[#445249]">
                            {entry.school}
                            {entry.school && entry.graduationClass ? ' · ' : ''}
                            {entry.graduationClass ? `Class of ${entry.graduationClass}` : ''}
                          </p>
                        )}

                        {adminPhone && (
                          <p className="text-xs">
                            <a
                              href={`tel:${adminPhone}`}
                              className="inline-flex items-center gap-1 font-mono font-semibold text-[#154D32] underline underline-offset-2"
                            >
                              <PhoneCall className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{adminPhone}</span>
                            </a>
                          </p>
                        )}

                        {entry.notes && (
                          <p className="text-xs leading-relaxed text-[#445249]">
                            <span className="font-semibold text-[#17211B]">
                              {t.notePrefix}
                            </span>{' '}
                            {entry.notes}
                          </p>
                        )}

                        <p className="text-xs text-[#5A685F]">
                          <time
                            dateTime={new Date(entry.createdAtMs).toISOString()}
                            className="tabular-nums"
                          >
                            {dateFormat.format(new Date(entry.createdAtMs))}
                          </time>
                        </p>
                      </div>

                      {canRemove && (
                        <button
                          type="button"
                          aria-label={t.removeAriaLabel(entry.fullName)}
                          onClick={() => onRequestRemoveRsvp(entry)}
                          className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.removeButton}</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
