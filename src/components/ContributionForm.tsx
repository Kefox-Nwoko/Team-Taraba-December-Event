import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CalendarX,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  LogOut,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {
  ADDITIONAL_CATEGORIES,
  CASH_MIN_AMOUNT,
  computeMenuStats,
  evaluateDishAvailability,
  PAYMENT_MODES,
  POTLUCK_CATEGORIES,
  validateContributionInput,
  type Contribution,
  type ContributionType,
  type MenuCategory,
  type MenuStats,
  type PaymentMode,
  type PaymentStatus,
  type ValidationErrorKey,
} from '../../shared/menu.ts';
import { validateRsvpInput, type RsvpStatus } from '../../shared/rsvp.ts';
import { GRADUATION_CLASSES, UNITY_SCHOOL_GROUPS } from '../../shared/schools.ts';
import type { TranslationBundle } from '../i18n/translations.ts';
import { fetchAuthorizedContacts } from '../services/contributions.ts';
import { normalizePhoneNumber } from '../../shared/members.ts';
import {
  checkPhoneBlockStatus,
  type GuestProfile,
} from '../services/members.ts';

interface ContributionFormProps {
  t: TranslationBundle;
  stats: MenuStats;
  contributions: Contribution[];
  ownContributions: Contribution[];
  clientId: string;
  guestProfile: GuestProfile;
  isAdmin: boolean;
  isSigningIn: boolean;
  authError: string | null;
  onClearAuthError: () => void;
  onVerifyWhatsApp: (
    phone: string,
    profile?: { displayName?: string; school?: string; graduationClass?: string },
  ) => Promise<boolean>;
  onSignOut: () => void;
  numberFormat: Intl.NumberFormat;
  rsvpComingCount: number;
  onOpenRsvpPage: () => void;
  onSubmitContribution: (payload: {
    fullName: string;
    school: string;
    graduationClass: string;
    whatsappNumber: string;
    contributionType: ContributionType;
    dishes: string[];
    servingQuantity: string;
    cashAmount?: number | string;
    paymentStatus?: PaymentStatus;
    paymentMode?: PaymentMode;
    notes: string;
    attendingStatus: RsvpStatus;
  }) => Promise<{ ok: boolean; errors?: ValidationErrorKey[] }>;
  onUpdateContribution: (
    id: string,
    payload: {
      fullName: string;
      school: string;
      graduationClass: string;
      whatsappNumber: string;
      contributionType: ContributionType;
      dishes: string[];
      servingQuantity: string;
      cashAmount?: number | string;
      paymentStatus?: PaymentStatus;
      paymentMode?: PaymentMode;
      notes: string;
      attendingStatus: RsvpStatus;
    },
  ) => Promise<{ ok: boolean; errors?: ValidationErrorKey[] }>;
  onRequestRemoveContribution: (entry: Contribution) => void;
  onSubmitRsvpOnly: (payload: {
    fullName: string;
    school: string;
    graduationClass: string;
    whatsappNumber?: string;
    attendingStatus: RsvpStatus;
    notes: string;
  }) => Promise<boolean>;
}

const CASH_PRESETS = [5000, 10000, 20000, 50000];

type PhoneLookupState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'verified'; label: string }
  | { status: 'error'; message: string };

export function ContributionForm({
  t,
  stats,
  contributions,
  ownContributions,
  clientId,
  guestProfile,
  isAdmin,
  isSigningIn,
  authError,
  onClearAuthError,
  onVerifyWhatsApp,
  onSignOut,
  numberFormat,
  rsvpComingCount,
  onOpenRsvpPage,
  onSubmitContribution,
  onUpdateContribution,
  onRequestRemoveContribution,
  onSubmitRsvpOnly,
}: ContributionFormProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [school, setSchool] = useState('');
  const [graduationClass, setGraduationClass] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [phoneLookup, setPhoneLookup] = useState<PhoneLookupState>({ status: 'idle' });
  const [attendingStatus, setAttendingStatus] = useState<RsvpStatus>('coming');
  const [contributionType, setContributionType] = useState<ContributionType>('Bringing food');
  const [selectedDishes, setSelectedDishes] = useState<Set<string>>(() => new Set());
  const [servingQuantity, setServingQuantity] = useState('');
  const [cashAmount, setCashAmount] = useState(String(CASH_MIN_AMOUNT));
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Bank Transfer');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ValidationErrorKey[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasSavedGuest = Boolean(guestProfile.phoneNumber);

  const effectiveStats = useMemo(
    () =>
      editingId
        ? computeMenuStats(contributions.filter((entry) => entry.id !== editingId))
        : stats,
    [contributions, editingId, stats],
  );

  const resetFormFields = () => {
    setEditingId(null);
    setFullName(guestProfile.displayName || '');
    setSchool(guestProfile.school || '');
    setGraduationClass(guestProfile.graduationClass || '');
    setWhatsappNumber(guestProfile.phoneNumber || '');
    setPhoneLookup({ status: 'idle' });
    setAttendingStatus('coming');
    setContributionType('Bringing food');
    setSelectedDishes(new Set());
    setServingQuantity('');
    setCashAmount(String(CASH_MIN_AMOUNT));
    setPaymentStatus('paid');
    setPaymentMode('Bank Transfer');
    setNotes('');
    setFieldErrors([]);
  };

  useEffect(() => {
    if (editingId && !ownContributions.some((entry) => entry.id === editingId)) {
      setEditingId(null);
    }
  }, [ownContributions, editingId]);

  useEffect(() => {
    if (!editingId && guestProfile.displayName && !fullName) {
      setFullName(guestProfile.displayName);
    }
    if (!editingId && guestProfile.school && !school) {
      setSchool(guestProfile.school);
    }
    if (!editingId && guestProfile.graduationClass && !graduationClass) {
      setGraduationClass(guestProfile.graduationClass);
    }
    if (!editingId && guestProfile.phoneNumber && !whatsappNumber) {
      setWhatsappNumber(guestProfile.phoneNumber);
    }
  }, [editingId, guestProfile, fullName, school, graduationClass, whatsappNumber]);

  const runPhoneBlockCheck = async (rawValue: string): Promise<boolean> => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      setPhoneLookup({ status: 'error', message: t.authMemberErrorInvalidPhone });
      return false;
    }

    setPhoneLookup({ status: 'checking' });
    try {
      const res = await checkPhoneBlockStatus(trimmed);
      if (res.status === 'allowed') {
        if (res.displayName) {
          setPhoneLookup({ status: 'verified', label: `${res.displayName}` });
          if (!fullName.trim()) {
            setFullName(res.displayName);
          }
        } else {
          setPhoneLookup({ status: 'idle' });
        }
        return true;
      }
      if (res.status === 'blocked') {
        setPhoneLookup({ status: 'error', message: t.authMemberErrorBlocked });
      } else {
        setPhoneLookup({ status: 'error', message: t.authMemberErrorInvalidPhone });
      }
      return false;
    } catch {
      setPhoneLookup({ status: 'idle' });
      return true;
    }
  };

  const handleStartEdit = (entry: Contribution) => {
    setEditingId(entry.id);
    setFullName(entry.fullName);
    setSchool(entry.school || guestProfile.school || '');
    setGraduationClass(entry.graduationClass || guestProfile.graduationClass || '');
    setWhatsappNumber(guestProfile.phoneNumber || '');
    setPhoneLookup({ status: 'idle' });
    setAttendingStatus('coming');
    setContributionType(entry.contributionType);
    setSelectedDishes(new Set(entry.dishes));
    setServingQuantity(entry.servingQuantity);
    setCashAmount(String(entry.cashAmount && entry.cashAmount >= CASH_MIN_AMOUNT ? entry.cashAmount : CASH_MIN_AMOUNT));
    setPaymentStatus(entry.paymentStatus ?? 'paid');
    setPaymentMode(entry.paymentMode ?? 'Bank Transfer');
    setNotes(entry.notes);
    setFieldErrors([]);

    void fetchAuthorizedContacts([entry], clientId, isAdmin)
      .then((map) => {
        if (map[entry.id]) {
          setWhatsappNumber(map[entry.id]);
        }
      })
      .catch(() => {
        // Ignore contact prefetch failure
      });

    document.getElementById('full-name')?.focus();
  };

  const toggleDish = (dishName: string) => {
    setSelectedDishes((prev) => {
      const next = new Set(prev);
      if (next.has(dishName)) {
        next.delete(dishName);
      } else {
        next.add(dishName);
      }
      return next;
    });
    setFieldErrors((prev) =>
      prev.filter((err) => err !== 'dishesRequired' && err !== 'riceCapExceeded' && err !== 'soupCapExceeded'),
    );
  };

  const hasError = (...keys: ValidationErrorKey[]) =>
    keys.some((key) => fieldErrors.includes(key));

  const firstErrorText = (...keys: ValidationErrorKey[]): string | null => {
    for (const key of keys) {
      if (fieldErrors.includes(key)) {
        return t.errors[key];
      }
    }
    return null;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const effectivePhone = whatsappNumber.trim() || guestProfile.phoneNumber || '';
    const hasValidPhoneFormat = Boolean(normalizePhoneNumber(effectivePhone));
    if (!hasValidPhoneFormat) {
      setPhoneLookup({ status: 'error', message: t.authMemberErrorInvalidPhone });
    }

    if (!editingId && attendingStatus === 'not_coming') {
      const rsvpCheck = validateRsvpInput({
        fullName,
        school,
        graduationClass,
        attendingStatus,
        notes,
      });

      if (!rsvpCheck.valid) {
        const mappedErrors: ValidationErrorKey[] = [];
        if (rsvpCheck.errors.includes('fullNameRequired')) mappedErrors.push('fullNameRequired');
        if (rsvpCheck.errors.includes('fullNameTooLong')) mappedErrors.push('fullNameTooLong');
        if (rsvpCheck.errors.includes('schoolRequired')) mappedErrors.push('schoolRequired');
        if (rsvpCheck.errors.includes('schoolInvalid')) mappedErrors.push('schoolInvalid');
        if (rsvpCheck.errors.includes('graduationClassRequired')) {
          mappedErrors.push('graduationClassRequired');
        }
        if (rsvpCheck.errors.includes('graduationClassInvalid')) {
          mappedErrors.push('graduationClassInvalid');
        }
        if (rsvpCheck.errors.includes('rsvpNotesTooLong')) mappedErrors.push('notesTooLong');
        setFieldErrors(mappedErrors);
        if (!hasValidPhoneFormat) {
          document.getElementById('whatsapp-number')?.focus();
        } else if (mappedErrors.includes('fullNameRequired') || mappedErrors.includes('fullNameTooLong')) {
          document.getElementById('full-name')?.focus();
        } else if (mappedErrors.includes('schoolRequired') || mappedErrors.includes('schoolInvalid')) {
          document.getElementById('unity-school')?.focus();
        } else if (
          mappedErrors.includes('graduationClassRequired') ||
          mappedErrors.includes('graduationClassInvalid')
        ) {
          document.getElementById('graduation-class')?.focus();
        }
        return;
      }

      const verified = await onVerifyWhatsApp(effectivePhone, {
        displayName: fullName.trim(),
        school: school.trim(),
        graduationClass: graduationClass.trim(),
      });
      if (!verified) {
        document.getElementById('whatsapp-number')?.focus();
        return;
      }

      setFieldErrors([]);
      setIsSubmitting(true);
      try {
        const ok = await onSubmitRsvpOnly({
          fullName: fullName.trim(),
          school: school.trim(),
          graduationClass: graduationClass.trim(),
          whatsappNumber: whatsappNumber.trim(),
          attendingStatus,
          notes: notes.trim(),
        });
        if (ok) {
          resetFormFields();
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const dishesArray = Array.from(selectedDishes);
    const localValidation = validateContributionInput(
      {
        fullName,
        school,
        graduationClass,
        whatsappNumber: effectivePhone,
        contributionType,
        dishes: dishesArray,
        servingQuantity,
        ...(contributionType === 'Cash for drinks & service'
          ? { cashAmount, paymentStatus, paymentMode }
          : {}),
        notes,
      },
      effectiveStats,
    );

    if (!localValidation.valid) {
      setFieldErrors(localValidation.errors);
      if (!hasValidPhoneFormat) {
        document.getElementById('whatsapp-number')?.focus();
      } else if (
        localValidation.errors.includes('fullNameRequired') ||
        localValidation.errors.includes('fullNameTooLong')
      ) {
        document.getElementById('full-name')?.focus();
      } else if (
        localValidation.errors.includes('schoolRequired') ||
        localValidation.errors.includes('schoolInvalid')
      ) {
        document.getElementById('unity-school')?.focus();
      } else if (
        localValidation.errors.includes('graduationClassRequired') ||
        localValidation.errors.includes('graduationClassInvalid')
      ) {
        document.getElementById('graduation-class')?.focus();
      } else if (
        localValidation.errors.includes('cashAmountRequired') ||
        localValidation.errors.includes('cashAmountTooLow') ||
        localValidation.errors.includes('cashAmountTooHigh')
      ) {
        document.getElementById('cash-amount')?.focus();
      } else if (localValidation.errors.includes('dishesRequired')) {
        document.getElementById('dish-selection-section')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      } else if (
        localValidation.errors.includes('servingQuantityRequired') ||
        localValidation.errors.includes('servingQuantityTooLong')
      ) {
        document.getElementById('serving-quantity')?.focus();
      }
      return;
    }

    const verified = await onVerifyWhatsApp(effectivePhone, {
      displayName: fullName.trim(),
      school: school.trim(),
      graduationClass: graduationClass.trim(),
    });
    if (!verified) {
      document.getElementById('whatsapp-number')?.focus();
      return;
    }

    setFieldErrors([]);
    setIsSubmitting(true);

    try {
      const payload = {
        fullName: fullName.trim(),
        school: school.trim(),
        graduationClass: graduationClass.trim(),
        whatsappNumber: effectivePhone,
        contributionType,
        dishes: contributionType === 'Bringing food' ? dishesArray : [],
        servingQuantity: contributionType === 'Bringing food' ? servingQuantity.trim() : '',
        ...(contributionType === 'Cash for drinks & service'
          ? { cashAmount, paymentStatus, paymentMode }
          : {}),
        notes: notes.trim(),
        attendingStatus,
      };

      const result = editingId
        ? await onUpdateContribution(editingId, payload)
        : await onSubmitContribution(payload);

      if (result.ok) {
        resetFormFields();
      } else if (result.errors && result.errors.length > 0) {
        setFieldErrors(result.errors);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const nameError = firstErrorText('fullNameRequired', 'fullNameTooLong');
  const schoolError = firstErrorText('schoolRequired', 'schoolInvalid');
  const graduationClassError = firstErrorText('graduationClassRequired', 'graduationClassInvalid');
  const whatsappFieldError =
    firstErrorText('whatsappTooLong') ||
    (phoneLookup.status === 'error' ? phoneLookup.message : null) ||
    authError;
  const dishesError = firstErrorText('dishesRequired', 'invalidDish', 'riceCapExceeded', 'soupCapExceeded');
  const quantityError = firstErrorText('servingQuantityRequired', 'servingQuantityTooLong');
  const cashAmountError = firstErrorText('cashAmountRequired', 'cashAmountTooLow', 'cashAmountTooHigh');
  const notesError = firstErrorText('notesTooLong');

  const isRsvpOnly = !editingId && attendingStatus === 'not_coming';
  const isFood = !isRsvpOnly && contributionType === 'Bringing food';
  const isCash = !isRsvpOnly && contributionType === 'Cash for drinks & service';

  const signedInDisplayLabel = isAdmin
    ? t.organizerVerifiedBadge
    : guestProfile.displayName ||
      guestProfile.maskedPhone ||
      t.authVerifiedMemberBadge;

  const showSessionSection = hasSavedGuest || isAdmin || ownContributions.length > 0;

  const renderCategoryBlock = (category: MenuCategory) => {
    const catStrings = t.categories[category.id];
    const isRice = category.id === 'rice';
    const isSoup = category.id === 'soup';
    const currentCount = isRice
      ? effectiveStats.riceCount
      : isSoup
      ? effectiveStats.soupCount
      : null;
    const maxCount = category.maxVarieties;
    const isFull =
      (isRice && effectiveStats.riceFull) || (isSoup && effectiveStats.soupFull);

    return (
      <fieldset key={category.id} className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFECE6] pb-2">
          <legend className="text-sm font-semibold text-[#17211B]">{catStrings.title}</legend>
          <span
            className={`text-xs font-medium tabular-nums ${
              isFull ? 'font-semibold text-[#B91C1C]' : 'text-[#5A685F]'
            }`}
          >
            {currentCount !== null && maxCount !== null
              ? isFull
                ? t.limitReached(currentCount, maxCount)
                : `${t.claimedRatio(currentCount, maxCount)} · ${catStrings.limitNote}`
              : catStrings.limitNote}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {category.items.map((item) => {
            const availability = evaluateDishAvailability(
              item.name,
              selectedDishes,
              effectiveStats,
            );
            const isChecked = selectedDishes.has(item.name);
            const localizedDishName = t.dishes[item.name] ?? item.name;
            const dietaryLabel = item.dietary?.length
              ? item.dietary.map((d) => t.dietary[d]).join(' · ')
              : null;

            return (
              <label
                key={item.name}
                className={`flex min-h-[52px] items-start gap-3 rounded-lg border p-3 transition-colors ${
                  availability.isDisabled
                    ? 'cursor-not-allowed border-[#E6E4DD] bg-[#F5F4F0] opacity-65'
                    : isChecked
                    ? 'cursor-pointer border-[#154D32] bg-[#F2F7F4]'
                    : availability.isClaimedBySomeone
                    ? 'cursor-pointer border-[#E7C98B] bg-[#FFFDF6] hover:border-[#154D32]'
                    : 'cursor-pointer border-[#D8D5CC] bg-white hover:border-[#154D32]/70'
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  disabled={availability.isDisabled}
                  onChange={() => toggleDish(item.name)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[#154D32] disabled:cursor-not-allowed"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium ${
                        availability.isDisabled
                          ? 'line-through text-[#6B7970]'
                          : 'text-[#17211B]'
                      }`}
                    >
                      {localizedDishName}
                    </span>
                    {availability.isDisabled && (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[#6B7970]" aria-hidden="true" />
                    )}
                  </div>

                  {dietaryLabel && (
                    <p className="mt-0.5 text-xs text-[#5A685F]">{dietaryLabel}</p>
                  )}

                  {availability.isClaimedBySomeone && (
                    <p className="mt-1 text-xs font-medium text-[#92400E]">
                      {t.claimedBy(availability.claimers.join(', '))}
                    </p>
                  )}

                  {availability.isDisabled && availability.lockReason && (
                    <p className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {availability.lockReason === 'rice_cap' ? t.lockedRiceCap : t.lockedSoupCap}
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  };

  return (
    <section id="signup-form-section" aria-label={t.tabSignUp}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xl border border-[#E6E4DD] bg-white p-5 sm:p-7 space-y-8"
      >
        {showSessionSection && (
          <div className="space-y-3">
            {(hasSavedGuest || isAdmin) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4E3D9] bg-[#F2F7F4] px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[#154D32]">
                  {isAdmin ? (
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#154D32]"
                      aria-label={t.organizerVerifiedBadge}
                    />
                  ) : (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[#154D32]"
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
                      setPhoneLookup({ status: 'idle' });
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C5DEC9] bg-white px-3 py-1 text-xs font-semibold text-[#17211B] hover:border-[#154D32] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.authSignOut}</span>
                  </button>
                )}
              </div>
            )}

            {ownContributions.length > 0 && !editingId && (
              <div className="rounded-lg border border-[#C5DEC9] bg-[#F2F7F4] p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#154D32]">
                    {t.savedContributionHeading}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#445249]">
                    {t.savedContributionCountHint(ownContributions.length)}
                  </p>
                </div>

                <ul className="space-y-2">
                  {ownContributions.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-col gap-2.5 rounded-lg border border-[#D4E3D9] bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-[#17211B]">
                          {entry.fullName}
                          {entry.school && (
                            <span className="ms-1.5 text-xs font-normal text-[#5A685F]">
                              · {entry.school}
                              {entry.graduationClass ? ` (${entry.graduationClass})` : ''}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#445249]">
                          {entry.contributionType === 'Bringing food'
                            ? `${entry.dishes.map((d) => t.dishes[d] ?? d).join(', ')}${
                                entry.servingQuantity ? ` · ${entry.servingQuantity}` : ''
                              }`
                            : `${t.typeCashTitle}${
                                typeof entry.cashAmount === 'number' && entry.cashAmount >= CASH_MIN_AMOUNT
                                  ? ` · ₦${numberFormat.format(entry.cashAmount)}`
                                  : ''
                              } · ${
                                entry.paymentStatus === 'paid'
                                  ? t.paymentPaidBadge
                                  : t.paymentPendingBadge
                              }${entry.paymentMode ? ` (${entry.paymentMode})` : ''}`}
                        </p>
                        {entry.notes && (
                          <p className="text-xs text-[#5A685F] truncate">
                            {t.notePrefix} {entry.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(entry)}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#154D32] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#154D32] hover:bg-[#154D32] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.editButton}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={t.removeAriaLabel(entry.fullName)}
                          onClick={() => onRequestRemoveContribution(entry)}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#B91C1C] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.removeButton}</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {editingId && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#F3D799] bg-[#FFFBEB] px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#92400E]">
                  <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.editingBannerTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={resetFormFields}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#D97706]/40 bg-white px-2.5 py-1 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.cancelEditButton}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Step 1: Personal Details */}
        <div className="space-y-5">
          <h2 className="border-b border-[#E6E4DD] pb-3 text-lg font-semibold text-[#17211B]">
            {t.formSectionPersonal}
          </h2>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="whatsapp-number"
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
                  id="whatsapp-number"
                  name="whatsappNumber"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={whatsappNumber}
                  onChange={(e) => {
                    setWhatsappNumber(e.target.value);
                    if (phoneLookup.status !== 'idle') {
                      setPhoneLookup({ status: 'idle' });
                    }
                    if (authError) onClearAuthError();
                    if (hasError('whatsappTooLong')) {
                      setFieldErrors((prev) => prev.filter((err) => err !== 'whatsappTooLong'));
                    }
                  }}
                  onBlur={() => {
                    if (whatsappNumber.trim()) {
                      void runPhoneBlockCheck(whatsappNumber);
                    }
                  }}
                  placeholder={t.whatsappPlaceholder}
                  aria-required="true"
                  aria-invalid={Boolean(whatsappFieldError)}
                  aria-describedby={whatsappFieldError ? 'error-whatsapp' : 'hint-whatsapp'}
                  className={`min-h-[44px] w-full rounded-lg border bg-[#FAF9F6] ps-9 pe-3.5 py-2.5 text-base text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] transition-colors ${
                    whatsappFieldError
                      ? 'border-[#B91C1C]'
                      : phoneLookup.status === 'verified'
                      ? 'border-[#154D32]'
                      : 'border-[#D8D5CC]'
                  }`}
                />
              </div>
              {whatsappFieldError ? (
                <p id="error-whatsapp" role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {whatsappFieldError}
                </p>
              ) : (
                <p id="hint-whatsapp" className="mt-1.5 text-xs text-[#5A685F]">
                  {t.whatsappOptional}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="full-name"
                className="mb-1.5 block text-sm font-semibold text-[#17211B]"
              >
                {t.fullNameLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </label>
              <input
                id="full-name"
                name="fullName"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (hasError('fullNameRequired', 'fullNameTooLong')) {
                    setFieldErrors((prev) =>
                      prev.filter((err) => err !== 'fullNameRequired' && err !== 'fullNameTooLong'),
                    );
                  }
                }}
                placeholder={t.fullNamePlaceholder}
                aria-required="true"
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'error-full-name' : undefined}
                className={`min-h-[44px] w-full rounded-lg border bg-[#FAF9F6] px-3.5 py-2.5 text-base text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] transition-colors ${
                  nameError ? 'border-[#B91C1C]' : 'border-[#D8D5CC]'
                }`}
              />
              {nameError && (
                <p id="error-full-name" role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {nameError}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="unity-school"
                className="mb-1.5 block text-sm font-semibold text-[#17211B]"
              >
                {t.schoolLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </label>
              <select
                id="unity-school"
                name="school"
                required
                value={school}
                onChange={(e) => {
                  setSchool(e.target.value);
                  if (hasError('schoolRequired', 'schoolInvalid')) {
                    setFieldErrors((prev) =>
                      prev.filter((err) => err !== 'schoolRequired' && err !== 'schoolInvalid'),
                    );
                  }
                }}
                aria-required="true"
                aria-invalid={Boolean(schoolError)}
                aria-describedby={schoolError ? 'error-unity-school' : undefined}
                className={`min-h-[44px] w-full rounded-lg border bg-[#FAF9F6] px-3.5 py-2.5 text-base text-[#17211B] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] transition-colors ${
                  schoolError ? 'border-[#B91C1C]' : 'border-[#D8D5CC]'
                }`}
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
              {schoolError && (
                <p id="error-unity-school" role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {schoolError}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="graduation-class"
                className="mb-1.5 block text-sm font-semibold text-[#17211B]"
              >
                {t.graduationClassLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </label>
              <select
                id="graduation-class"
                name="graduationClass"
                required
                value={graduationClass}
                onChange={(e) => {
                  setGraduationClass(e.target.value);
                  if (hasError('graduationClassRequired', 'graduationClassInvalid')) {
                    setFieldErrors((prev) =>
                      prev.filter(
                        (err) =>
                          err !== 'graduationClassRequired' &&
                          err !== 'graduationClassInvalid',
                      ),
                    );
                  }
                }}
                aria-required="true"
                aria-invalid={Boolean(graduationClassError)}
                aria-describedby={graduationClassError ? 'error-graduation-class' : undefined}
                className={`min-h-[44px] w-full rounded-lg border bg-[#FAF9F6] px-3.5 py-2.5 text-base text-[#17211B] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] transition-colors ${
                  graduationClassError ? 'border-[#B91C1C]' : 'border-[#D8D5CC]'
                }`}
              >
                <option value="">{t.graduationClassPlaceholder}</option>
                {GRADUATION_CLASSES.map((year) => (
                  <option key={year} value={year}>
                    Class of {year}
                  </option>
                ))}
              </select>
              {graduationClassError && (
                <p id="error-graduation-class" role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {graduationClassError}
                </p>
              )}
            </div>
          </div>

          {/* RSVP Attendance Toggle */}
          <fieldset className="space-y-3 pt-1">
            <legend className="text-sm font-semibold text-[#17211B]">
              {t.rsvpAttendanceLabel}{' '}
              <span className="text-[#B91C1C]" aria-hidden="true">
                {t.requiredMark}
              </span>
            </legend>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label
                className={`flex min-h-[58px] cursor-pointer items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                  attendingStatus === 'coming'
                    ? 'border-[#154D32] bg-[#F2F7F4]'
                    : 'border-[#D8D5CC] bg-white hover:border-[#154D32]/60'
                }`}
              >
                <input
                  type="radio"
                  name="attendingStatus"
                  value="coming"
                  checked={attendingStatus === 'coming'}
                  onChange={() => {
                    setAttendingStatus('coming');
                    setFieldErrors([]);
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#154D32]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#17211B]">
                    <CalendarCheck className="h-4 w-4 shrink-0 text-[#154D32]" aria-hidden="true" />
                    <span>{t.rsvpComingTitle}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#4F5E55]">{t.rsvpComingDesc}</p>
                </div>
              </label>

              <label
                className={`flex min-h-[58px] items-start gap-3 rounded-lg border p-3.5 transition-colors ${
                  editingId
                    ? 'cursor-not-allowed border-[#E6E4DD] bg-[#F5F4F0] opacity-60'
                    : attendingStatus === 'not_coming'
                    ? 'cursor-pointer border-[#B45309] bg-[#FFFBEB]'
                    : 'cursor-pointer border-[#D8D5CC] bg-white hover:border-[#B45309]/60'
                }`}
              >
                <input
                  type="radio"
                  name="attendingStatus"
                  value="not_coming"
                  disabled={Boolean(editingId)}
                  checked={attendingStatus === 'not_coming'}
                  onChange={() => {
                    setAttendingStatus('not_coming');
                    setFieldErrors([]);
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#B45309] disabled:cursor-not-allowed"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#17211B]">
                    <CalendarX className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                    <span>{t.rsvpNotComingTitle}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#4F5E55]">{t.rsvpNotComingDesc}</p>
                </div>
              </label>

              <button
                type="button"
                onClick={onOpenRsvpPage}
                className="flex min-h-[58px] cursor-pointer items-center justify-between gap-2 rounded-lg bg-[#154D32] p-3.5 text-left text-white hover:bg-[#0F3824] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>View RSVP List</span>
                  </div>
                  <p className="mt-0.5 text-xs text-white/85">
                    {numberFormat.format(rsvpComingCount)} coming
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-white/90" aria-hidden="true" />
              </button>
            </div>
          </fieldset>
        </div>

        {/* Step 2: Contribution Type (shown when coming) */}
        {!isRsvpOnly && (
          <fieldset className="space-y-3 border-t border-[#E6E4DD] pt-6">
            <legend className="text-sm font-semibold text-[#17211B]">
              {t.contributionTypeLabel}{' '}
              <span className="text-[#B91C1C]" aria-hidden="true">
                {t.requiredMark}
              </span>
            </legend>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex min-h-[60px] cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                  isFood
                    ? 'border-[#154D32] bg-[#F2F7F4]'
                    : 'border-[#D8D5CC] bg-white hover:border-[#154D32]/60'
                }`}
              >
                <input
                  type="radio"
                  name="contributionType"
                  value="Bringing food"
                  checked={isFood}
                  onChange={() => {
                    setContributionType('Bringing food');
                    setFieldErrors([]);
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#154D32]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#17211B]">
                    <Utensils className="h-4 w-4 shrink-0 text-[#154D32]" aria-hidden="true" />
                    <span>{t.typeFoodTitle}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#4F5E55]">{t.typeFoodDesc}</p>
                </div>
              </label>

              <label
                className={`flex min-h-[60px] cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                  isCash
                    ? 'border-[#B45309] bg-[#FFFBEB]'
                    : 'border-[#D8D5CC] bg-white hover:border-[#B45309]/60'
                }`}
              >
                <input
                  type="radio"
                  name="contributionType"
                  value="Cash for drinks & service"
                  checked={isCash}
                  onChange={() => {
                    setContributionType('Cash for drinks & service');
                    setFieldErrors([]);
                  }}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#B45309]"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#17211B]">
                    <Wallet className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                    <span>{t.typeCashTitle}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#4F5E55]">{t.typeCashDesc}</p>
                </div>
              </label>
            </div>
          </fieldset>
        )}

        {/* Conditional: Cash Confirmation OR Food Selection (when coming) */}
        {isRsvpOnly ? null : isCash ? (
          <div className="space-y-6 border-t border-[#E6E4DD] pt-6">
            <div className="rounded-lg border border-[#F3D799] bg-[#FFFBEB] p-4">
              <h3 className="text-sm font-semibold text-[#78350F]">{t.cashBoxTitle}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#92400E]">{t.cashBoxDesc}</p>
            </div>

            <div className="space-y-2.5">
              <label
                htmlFor="cash-amount"
                className="block text-sm font-semibold text-[#17211B]"
              >
                {t.cashAmountLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </label>

              <div className="flex flex-wrap gap-2">
                {CASH_PRESETS.map((preset) => {
                  const selected = Number(cashAmount) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setCashAmount(String(preset));
                        setFieldErrors((prev) =>
                          prev.filter(
                            (err) =>
                              err !== 'cashAmountRequired' &&
                              err !== 'cashAmountTooLow' &&
                              err !== 'cashAmountTooHigh',
                          ),
                        );
                      }}
                      className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                        selected
                          ? 'border-[#154D32] bg-[#F2F7F4] text-[#154D32]'
                          : 'border-[#D8D5CC] bg-white text-[#17211B] hover:border-[#154D32]/60'
                      }`}
                    >
                      ₦{numberFormat.format(preset)}
                    </button>
                  );
                })}
              </div>

              <input
                id="cash-amount"
                name="cashAmount"
                type="number"
                min={CASH_MIN_AMOUNT}
                step={500}
                inputMode="numeric"
                required
                value={cashAmount}
                onChange={(e) => {
                  setCashAmount(e.target.value);
                  if (hasError('cashAmountRequired', 'cashAmountTooLow', 'cashAmountTooHigh')) {
                    setFieldErrors((prev) =>
                      prev.filter(
                        (err) =>
                          err !== 'cashAmountRequired' &&
                          err !== 'cashAmountTooLow' &&
                          err !== 'cashAmountTooHigh',
                      ),
                    );
                  }
                }}
                placeholder={t.cashAmountPlaceholder}
                aria-required="true"
                aria-invalid={Boolean(cashAmountError)}
                aria-describedby={cashAmountError ? 'error-cash-amount' : 'hint-cash-amount'}
                className={`min-h-[44px] w-full rounded-lg border bg-[#FAF9F6] px-3.5 py-2.5 text-base font-mono tabular-nums text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] transition-colors ${
                  cashAmountError ? 'border-[#B91C1C]' : 'border-[#D8D5CC]'
                }`}
              />
              <p id="hint-cash-amount" className="text-xs text-[#5A685F]">
                {t.cashAmountHint}
              </p>
              {cashAmountError && (
                <p id="error-cash-amount" role="alert" className="text-xs font-semibold text-[#B91C1C]">
                  {cashAmountError}
                </p>
              )}
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-[#17211B]">
                {t.paymentStatusLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </legend>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border p-3.5 transition-colors ${
                    paymentStatus === 'paid'
                      ? 'border-[#154D32] bg-[#F2F7F4]'
                      : 'border-[#D8D5CC] bg-white hover:border-[#154D32]/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentStatus"
                    value="paid"
                    checked={paymentStatus === 'paid'}
                    onChange={() => setPaymentStatus('paid')}
                    className="h-5 w-5 shrink-0 accent-[#154D32]"
                  />
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#154D32]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#17211B]">
                    {t.paymentPaidLabel}
                  </span>
                </label>

                <label
                  className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-lg border p-3.5 transition-colors ${
                    paymentStatus === 'pending'
                      ? 'border-[#B45309] bg-[#FFFBEB]'
                      : 'border-[#D8D5CC] bg-white hover:border-[#B45309]/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentStatus"
                    value="pending"
                    checked={paymentStatus === 'pending'}
                    onChange={() => setPaymentStatus('pending')}
                    className="h-5 w-5 shrink-0 accent-[#B45309]"
                  />
                  <Clock className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[#17211B]">
                    {t.paymentPendingLabel}
                  </span>
                </label>
              </div>
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-[#17211B]">
                {t.paymentModeLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </legend>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {PAYMENT_MODES.map((mode) => {
                  const selected = paymentMode === mode;
                  return (
                    <label
                      key={mode}
                      className={`flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-center text-sm font-semibold transition-colors ${
                        selected
                          ? 'border-[#154D32] bg-[#F2F7F4] text-[#154D32]'
                          : 'border-[#D8D5CC] bg-white text-[#17211B] hover:border-[#154D32]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMode"
                        value={mode}
                        checked={selected}
                        onChange={() => setPaymentMode(mode)}
                        className="sr-only"
                      />
                      <span>{mode}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>
        ) : (
          <div id="dish-selection-section" className="space-y-6 border-t border-[#E6E4DD] pt-6">
            <div>
              <h2 className="text-sm font-semibold text-[#17211B]">
                {t.dishSelectionLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </h2>
              <p className="mt-1 text-xs text-[#4F5E55]">{t.dishSelectionRule}</p>
              {dishesError && (
                <p id="error-dishes" role="alert" className="mt-2 text-xs font-semibold text-[#B91C1C]">
                  {dishesError}
                </p>
              )}
            </div>

            {/* Potluck Dish List */}
            <div className="space-y-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#154D32]">
                {t.potluckDishesHeading}
              </h3>
              {POTLUCK_CATEGORIES.map((category) => renderCategoryBlock(category))}
            </div>

            {/* Additionals (Snacks & Sweets — separate from Potluck List) */}
            {ADDITIONAL_CATEGORIES.length > 0 && (
              <div
                aria-labelledby="additionals-section-heading"
                className="space-y-5 rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] p-4 sm:p-5"
              >
                <div>
                  <h3
                    id="additionals-section-heading"
                    className="text-sm font-semibold text-[#17211B]"
                  >
                    {t.additionalsHeading}
                  </h3>
                  <p className="mt-1 text-xs text-[#5A685F]">{t.additionalsNote}</p>
                </div>

                {ADDITIONAL_CATEGORIES.map((category) => renderCategoryBlock(category))}
              </div>
            )}

            {/* Serving Quantity */}
            <div className="border-t border-[#E6E4DD] pt-6">
              <label
                htmlFor="serving-quantity"
                className="mb-1.5 block text-sm font-semibold text-[#17211B]"
              >
                {t.servingQuantityLabel}{' '}
                <span className="text-[#B91C1C]" aria-hidden="true">
                  {t.requiredMark}
                </span>
              </label>
              <input
                id="serving-quantity"
                name="servingQuantity"
                type="text"
                value={servingQuantity}
                onChange={(e) => {
                  setServingQuantity(e.target.value);
                  if (hasError('servingQuantityRequired', 'servingQuantityTooLong')) {
                    setFieldErrors((prev) =>
                      prev.filter(
                        (err) =>
                          err !== 'servingQuantityRequired' &&
                          err !== 'servingQuantityTooLong',
                      ),
                    );
                  }
                }}
                placeholder={t.servingQuantityPlaceholder}
                aria-required={isFood}
                aria-invalid={Boolean(quantityError)}
                aria-describedby={quantityError ? 'error-quantity' : undefined}
                className={`min-h-[44px] w-full rounded-lg border bg-[#FAF9F6] px-3.5 py-2.5 text-base text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] transition-colors ${
                  quantityError ? 'border-[#B91C1C]' : 'border-[#D8D5CC]'
                }`}
              />
              {quantityError && (
                <p id="error-quantity" role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
                  {quantityError}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Notes */}
        <div className="border-t border-[#E6E4DD] pt-6">
          <label htmlFor="notes" className="mb-1.5 block text-sm font-semibold text-[#17211B]">
            {t.notesLabel}{' '}
            <span className="text-xs font-normal text-[#5A685F]">({t.notesOptional})</span>
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              if (hasError('notesTooLong')) {
                setFieldErrors((prev) => prev.filter((err) => err !== 'notesTooLong'));
              }
            }}
            placeholder={isRsvpOnly ? t.rsvpNotesPlaceholder : t.notesPlaceholder}
            aria-invalid={Boolean(notesError)}
            aria-describedby={notesError ? 'error-notes' : undefined}
            className={`w-full rounded-lg border bg-[#FAF9F6] px-3.5 py-2.5 text-base text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#154D32] transition-colors ${
              notesError ? 'border-[#B91C1C]' : 'border-[#D8D5CC]'
            }`}
          />
          {notesError && (
            <p id="error-notes" role="alert" className="mt-1.5 text-xs font-semibold text-[#B91C1C]">
              {notesError}
            </p>
          )}
        </div>

        {/* Primary Submit Action */}
        <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
          {editingId && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={resetFormFields}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-[#D8D5CC] bg-white px-5 py-3 text-sm font-semibold text-[#17211B] hover:border-[#154D32] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-colors sm:w-auto"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{t.cancelEditButton}</span>
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting || isSigningIn}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#154D32] px-6 py-3 text-base font-semibold text-white hover:bg-[#0F3824] active:scale-[0.99] disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#154D32] transition-all"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            <span>
              {isSubmitting
                ? editingId
                  ? t.savingChangesButton
                  : t.submittingButton
                : isSigningIn
                ? t.authVerifying
                : editingId
                ? t.saveChangesButton
                : isRsvpOnly
                ? t.rsvpSubmitOnlyButton
                : t.submitButton}
            </span>
          </button>
          <span className="sr-only">
            {numberFormat.format(selectedDishes.size)} dishes selected
          </span>
        </div>
      </form>
    </section>
  );
}
