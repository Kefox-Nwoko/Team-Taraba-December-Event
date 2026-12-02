import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  normalizePhoneNumber,
  type BlockedNumber,
  type ExtractedMember,
  type GroupMember,
} from '../shared/members.ts';
import {
  computeMenuStats,
  type Contribution,
  type ContributionType,
  type PaymentMode,
  type PaymentStatus,
  type ValidationErrorKey,
} from '../shared/menu.ts';
import {
  computeRsvpStats,
  formatRsvpWhatsAppList,
  type RsvpEntry,
  type RsvpStatus,
} from '../shared/rsvp.ts';
import { AdminPasscodeModal } from './components/AdminPasscodeModal.tsx';
import { CapTracker } from './components/CapTracker.tsx';
import { ConfirmModal } from './components/ConfirmModal.tsx';
import { ContributionForm } from './components/ContributionForm.tsx';
import { MembersAdminPanel } from './components/MembersAdminPanel.tsx';
import { RsvpListPage } from './components/RsvpListPage.tsx';
import { ToastStack, type ToastMessage } from './components/ToastStack.tsx';
import { TopBar } from './components/TopBar.tsx';
import { getLocaleInfo, TRANSLATIONS } from './i18n/translations.ts';
import { type AdminAuthSession } from './services/admin.ts';
import {
  adminDeleteContributionInFirestore,
  ContributionValidationError,
  createContributionInFirestore,
  fetchAuthorizedContacts,
  removeOwnContributionInFirestore,
  subscribeContributions,
  updateContributionInFirestore,
} from './services/contributions.ts';
import {
  blockPhoneNumberInFirestore,
  importGroupMembersInFirestore,
  MemberAuthError,
  readGuestProfile,
  removeGroupMemberInFirestore,
  saveGuestProfile,
  subscribeBlockedNumbers,
  subscribeGroupMembers,
  unblockPhoneNumberInFirestore,
  verifyGuestPhoneNotBlocked,
  type GuestProfile,
} from './services/members.ts';
import {
  adminDeleteRsvpInFirestore,
  fetchAuthorizedRsvpContacts,
  removeOwnRsvpInFirestore,
  saveRsvpInFirestore,
  subscribeRsvps,
} from './services/rsvps.ts';

type AppPage = 'potluck' | 'rsvp';

function getInitialPage(): AppPage {
  if (typeof window === 'undefined') return 'potluck';
  const params = new URLSearchParams(window.location.search);
  return params.get('page') === 'rsvp' ? 'rsvp' : 'potluck';
}

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(getInitialPage);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [rsvps, setRsvps] = useState<RsvpEntry[]>([]);
  const [isRsvpLoading, setIsRsvpLoading] = useState(true);
  const [guestProfile, setGuestProfile] = useState<GuestProfile>(() => readGuestProfile());
  const [memberAuthError, setMemberAuthError] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminAuthSession | null>(null);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [isMembersLoading, setIsMembersLoading] = useState(false);
  const [blockedNumbers, setBlockedNumbers] = useState<BlockedNumber[]>([]);
  const [isBlockedLoading, setIsBlockedLoading] = useState(false);
  const [contribContacts, setContribContacts] = useState<Record<string, string>>({});
  const [rsvpContacts, setRsvpContacts] = useState<Record<string, string>>({});
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [pendingContributionDelete, setPendingContributionDelete] = useState<Contribution | null>(null);
  const [pendingRsvpDelete, setPendingRsvpDelete] = useState<RsvpEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const clipboardRef = useRef<HTMLTextAreaElement>(null);

  const t = TRANSLATIONS.en;
  const localeInfo = getLocaleInfo();
  const clientId = guestProfile.clientId;
  const isAdmin = adminSession !== null;

  const stats = useMemo(() => computeMenuStats(contributions), [contributions]);
  const rsvpStats = useMemo(() => computeRsvpStats(rsvps), [rsvps]);
  const ownContributions = useMemo(
    () => contributions.filter((entry) => entry.authorUid === clientId),
    [contributions, clientId],
  );
  const ownRsvp = useMemo(
    () => rsvps.find((entry) => entry.authorUid === clientId) ?? null,
    [rsvps, clientId],
  );

  const numberFormat = useMemo(
    () => new Intl.NumberFormat(localeInfo.bcp47),
    [localeInfo.bcp47],
  );

  const dateFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(localeInfo.bcp47, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [localeInfo.bcp47],
  );

  useEffect(() => {
    document.documentElement.lang = localeInfo.code;
    document.documentElement.dir = localeInfo.dir;
    document.title = activePage === 'rsvp' ? `${t.rsvpPageHeading} – ${t.heroTitle}` : t.heroTitle;
  }, [localeInfo, t.heroTitle, t.rsvpPageHeading, activePage]);

  useEffect(() => {
    const handlePopState = () => {
      setActivePage(getInitialPage());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const switchPage = useCallback((nextPage: AppPage) => {
    setActivePage(nextPage);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextPage === 'rsvp') {
        url.searchParams.set('page', 'rsvp');
      } else {
        url.searchParams.delete('page');
      }
      window.history.pushState({ page: nextPage }, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const addToast = useCallback(
    (text: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { id, text, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4200);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Subscribe to blocked phone numbers & optional group reference list while Admin is unlocked
  useEffect(() => {
    if (!isAdmin) {
      setGroupMembers([]);
      setBlockedNumbers([]);
      setIsMembersLoading(false);
      setIsBlockedLoading(false);
      return;
    }

    setIsMembersLoading(true);
    setIsBlockedLoading(true);

    const unsubscribeMembers = subscribeGroupMembers(
      (members) => {
        setGroupMembers(members);
        setIsMembersLoading(false);
      },
      (err) => {
        console.error('Group members listener error:', err);
        setIsMembersLoading(false);
      },
    );

    const unsubscribeBlocked = subscribeBlockedNumbers(
      (items) => {
        setBlockedNumbers(items);
        setIsBlockedLoading(false);
      },
      (err) => {
        console.error('Blocked numbers listener error:', err);
        setIsBlockedLoading(false);
      },
    );

    return () => {
      unsubscribeMembers();
      unsubscribeBlocked();
    };
  }, [isAdmin]);

  // Fetch registered guest WhatsApp phone numbers for Admin verification & call-back
  useEffect(() => {
    if (!isAdmin) {
      setContribContacts({});
      setRsvpContacts({});
      return;
    }

    let active = true;
    void Promise.all([
      fetchAuthorizedContacts(contributions, clientId, true),
      fetchAuthorizedRsvpContacts(rsvps, clientId, true),
    ])
      .then(([cMap, rMap]) => {
        if (!active) return;
        setContribContacts(cMap);
        setRsvpContacts(rMap);
      })
      .catch((err) => {
        console.error('Unable to load guest contact numbers:', err);
      });

    return () => {
      active = false;
    };
  }, [isAdmin, clientId, contributions, rsvps]);

  // Subscribe to real-time public Firestore contributions
  useEffect(() => {
    const unsubscribe = subscribeContributions(
      (entries) => {
        setContributions(entries);
      },
      (err) => {
        console.error('Firestore contributions listener error:', err);
        addToast(TRANSLATIONS.en.toastLoadError, 'error');
      },
    );

    return () => {
      unsubscribe();
    };
  }, [addToast]);

  // Subscribe to real-time public Firestore RSVPs (open for all)
  useEffect(() => {
    const unsubscribe = subscribeRsvps(
      (entries) => {
        setRsvps(entries);
        setIsRsvpLoading(false);
      },
      (err) => {
        console.error('Firestore RSVP listener error:', err);
        setIsRsvpLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, []);

  // Direct Firestore check against /blockedRegistry (no Firebase Auth required)
  const handleVerifyWhatsApp = useCallback(
    async (
      rawPhone: string,
      profile?: { displayName?: string; school?: string; graduationClass?: string },
    ): Promise<boolean> => {
      setIsSigningIn(true);
      setMemberAuthError(null);
      try {
        const updatedProfile = await verifyGuestPhoneNotBlocked(rawPhone, profile);
        setGuestProfile(updatedProfile);
        return true;
      } catch (err) {
        let message = t.authMemberErrorGeneric;
        if (err instanceof MemberAuthError) {
          if (err.code === 'invalidPhone') message = t.authMemberErrorInvalidPhone;
          else if (err.code === 'blocked') message = t.authMemberErrorBlocked;
        }
        setMemberAuthError(message);
        addToast(message, 'error');
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [addToast, t],
  );

  const handleSwitchGuest = useCallback(() => {
    const cleared = saveGuestProfile({
      phoneHash: undefined,
      phoneNumber: undefined,
      maskedPhone: undefined,
      displayName: undefined,
      school: undefined,
      graduationClass: undefined,
    });
    setGuestProfile(cleared);
    setMemberAuthError(null);
  }, []);

  const handleAdminAuthenticated = useCallback(
    (session: AdminAuthSession) => {
      setAdminSession(session);
      setMemberAuthError(null);
      addToast('Admin mode unlocked.', 'success');
    },
    [addToast],
  );

  const handleLockAdmin = useCallback(() => {
    setAdminSession(null);
    setGroupMembers([]);
    setBlockedNumbers([]);
    setContribContacts({});
    setRsvpContacts({});
    addToast('Admin mode locked.', 'success');
  }, [addToast]);

  const handleImportMembers = useCallback(
    async (
      entries: ExtractedMember[],
      source: 'extracted' | 'manual',
    ): Promise<{ addedCount: number; updatedCount: number } | null> => {
      if (!adminSession) {
        addToast(t.organizerAuthRequiredToast, 'error');
        return null;
      }

      try {
        const res = await importGroupMembersInFirestore(
          entries,
          source,
          adminSession.adminKeyHash,
        );
        addToast(
          `Reference list updated: ${res.addedCount} added, ${res.updatedCount} updated.`,
          'success',
        );
        return res;
      } catch (err) {
        console.error('Import members error:', err);
        addToast('Could not save members to the database. Please try again.', 'error');
        return null;
      }
    },
    [adminSession, addToast, t.organizerAuthRequiredToast],
  );

  const handleRemoveMember = useCallback(
    async (member: GroupMember): Promise<boolean> => {
      if (!adminSession) {
        addToast(t.organizerAuthRequiredToast, 'error');
        return false;
      }

      try {
        await removeGroupMemberInFirestore(member.phoneHash, adminSession.adminKeyHash);
        addToast(
          `Removed ${member.displayName || member.phoneNumber} from reference list.`,
          'success',
        );
        return true;
      } catch (err) {
        console.error('Remove member error:', err);
        addToast('Could not remove member. Please try again.', 'error');
        return false;
      }
    },
    [adminSession, addToast, t.organizerAuthRequiredToast],
  );

  const handleBlockNumber = useCallback(
    async (input: { phoneNumber: string; displayName?: string; reason?: string }): Promise<boolean> => {
      if (!adminSession) {
        addToast(t.organizerAuthRequiredToast, 'error');
        return false;
      }

      try {
        const blocked = await blockPhoneNumberInFirestore(input, adminSession.adminKeyHash);
        addToast(
          `Blocked ${blocked.phoneNumber}${blocked.displayName ? ` (${blocked.displayName})` : ''}. They can no longer register or submit.`,
          'success',
        );
        return true;
      } catch (err) {
        console.error('Block number error:', err);
        addToast('Could not block phone number. Please try again.', 'error');
        return false;
      }
    },
    [adminSession, addToast, t.organizerAuthRequiredToast],
  );

  const handleUnblockNumber = useCallback(
    async (blocked: BlockedNumber): Promise<boolean> => {
      if (!adminSession) {
        addToast(t.organizerAuthRequiredToast, 'error');
        return false;
      }

      try {
        await unblockPhoneNumberInFirestore(blocked.phoneHash, adminSession.adminKeyHash);
        addToast(`Unblocked ${blocked.phoneNumber}.`, 'success');
        return true;
      } catch (err) {
        console.error('Unblock number error:', err);
        addToast('Could not unblock phone number. Please try again.', 'error');
        return false;
      }
    },
    [adminSession, addToast, t.organizerAuthRequiredToast],
  );

  const handleDeleteGuestEntries = useCallback(
    async (input: {
      contributionIds: string[];
      rsvpIds: string[];
      fullName: string;
    }): Promise<boolean> => {
      if (!adminSession) {
        addToast(t.organizerAuthRequiredToast, 'error');
        return false;
      }

      try {
        let remainingContribs = [...contributions];
        for (const cid of input.contributionIds) {
          await adminDeleteContributionInFirestore(
            cid,
            remainingContribs,
            adminSession.adminKeyHash,
          );
          remainingContribs = remainingContribs.filter((entry) => entry.id !== cid);
        }
        for (const rid of input.rsvpIds) {
          await adminDeleteRsvpInFirestore(rid, adminSession.adminKeyHash);
        }
        addToast(`Removed entry for ${input.fullName}.`, 'success');
        return true;
      } catch (err) {
        console.error('Delete guest entries failed:', err);
        addToast(t.toastDeleteError, 'error');
        return false;
      }
    },
    [adminSession, contributions, addToast, t.organizerAuthRequiredToast, t.toastDeleteError],
  );

  const handleSubmitContribution = useCallback(
    async (payload: {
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
    }): Promise<{ ok: boolean; errors?: ValidationErrorKey[] }> => {
      const normalizedPhone = normalizePhoneNumber(
        payload.whatsappNumber || guestProfile.phoneNumber || '',
      );
      if (!normalizedPhone) {
        addToast(t.authMemberErrorInvalidPhone, 'error');
        return { ok: false };
      }

      try {
        await createContributionInFirestore(
          { ...payload, whatsappNumber: normalizedPhone },
          clientId,
          stats,
        );
        await saveRsvpInFirestore(
          {
            fullName: payload.fullName,
            school: payload.school,
            graduationClass: payload.graduationClass,
            whatsappNumber: normalizedPhone,
            attendingStatus: payload.attendingStatus,
            notes: payload.notes.slice(0, 300),
          },
          clientId,
          ownRsvp?.id,
        );
        addToast(t.toastSaved(payload.fullName), 'success');
        return { ok: true };
      } catch (err) {
        if (err instanceof ContributionValidationError) {
          const capError = err.errors.find(
            (e) => e === 'riceCapExceeded' || e === 'soupCapExceeded',
          );
          addToast(capError ? t.errors[capError] : t.toastFormError, 'error');
          return { ok: false, errors: err.errors };
        }
        console.error('Submit error:', err);
        addToast(t.toastFormError, 'error');
        return { ok: false };
      }
    },
    [clientId, guestProfile.phoneNumber, ownRsvp?.id, stats, addToast, t],
  );

  const handleUpdateContribution = useCallback(
    async (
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
    ): Promise<{ ok: boolean; errors?: ValidationErrorKey[] }> => {
      const normalizedPhone = normalizePhoneNumber(
        payload.whatsappNumber || guestProfile.phoneNumber || '',
      );
      if (!normalizedPhone) {
        addToast(t.authMemberErrorInvalidPhone, 'error');
        return { ok: false };
      }

      try {
        await updateContributionInFirestore(
          id,
          { ...payload, whatsappNumber: normalizedPhone },
          clientId,
          contributions,
        );
        await saveRsvpInFirestore(
          {
            fullName: payload.fullName,
            school: payload.school,
            graduationClass: payload.graduationClass,
            whatsappNumber: normalizedPhone,
            attendingStatus: payload.attendingStatus,
            notes: payload.notes.slice(0, 300),
          },
          clientId,
          ownRsvp?.id,
        );
        addToast(t.toastUpdated(payload.fullName), 'success');
        return { ok: true };
      } catch (err) {
        if (err instanceof ContributionValidationError) {
          const capError = err.errors.find(
            (e) => e === 'riceCapExceeded' || e === 'soupCapExceeded',
          );
          addToast(capError ? t.errors[capError] : t.toastFormError, 'error');
          return { ok: false, errors: err.errors };
        }
        console.error('Update error:', err);
        addToast(t.toastFormError, 'error');
        return { ok: false };
      }
    },
    [clientId, guestProfile.phoneNumber, contributions, ownRsvp?.id, addToast, t],
  );

  const handleSaveRsvp = useCallback(
    async (payload: {
      fullName: string;
      school: string;
      graduationClass: string;
      whatsappNumber?: string;
      attendingStatus: RsvpStatus;
      notes: string;
    }): Promise<boolean> => {
      const normalizedPhone = normalizePhoneNumber(
        payload.whatsappNumber || guestProfile.phoneNumber || '',
      );
      if (!normalizedPhone) {
        addToast(t.authMemberErrorInvalidPhone, 'error');
        return false;
      }

      try {
        await saveRsvpInFirestore(
          {
            ...payload,
            whatsappNumber: normalizedPhone,
          },
          clientId,
          ownRsvp?.id,
        );
        addToast(
          t.rsvpSavedToast(payload.fullName, payload.attendingStatus === 'coming'),
          'success',
        );
        return true;
      } catch (err) {
        console.error('Save RSVP failed:', err);
        addToast(t.rsvpSaveErrorToast, 'error');
        return false;
      }
    },
    [clientId, guestProfile.phoneNumber, ownRsvp?.id, addToast, t],
  );

  const handleConfirmDeleteRsvp = useCallback(async () => {
    if (!pendingRsvpDelete) return;
    setIsDeleting(true);
    try {
      if (adminSession) {
        await adminDeleteRsvpInFirestore(pendingRsvpDelete.id, adminSession.adminKeyHash);
      } else {
        await removeOwnRsvpInFirestore(pendingRsvpDelete.id);
      }
      setPendingRsvpDelete(null);
      addToast(t.rsvpDeletedToast, 'success');
    } catch (err) {
      console.error('RSVP delete failed:', err);
      addToast(t.toastDeleteError, 'error');
    } finally {
      setIsDeleting(false);
    }
  }, [pendingRsvpDelete, adminSession, addToast, t.rsvpDeletedToast, t.toastDeleteError]);

  const handleConfirmDeleteContribution = useCallback(async () => {
    if (!pendingContributionDelete) return;
    setIsDeleting(true);
    try {
      if (adminSession) {
        await adminDeleteContributionInFirestore(
          pendingContributionDelete.id,
          contributions,
          adminSession.adminKeyHash,
        );
      } else {
        await removeOwnContributionInFirestore(pendingContributionDelete.id, contributions);
      }
      setPendingContributionDelete(null);
      addToast(t.toastRemoved, 'success');
    } catch (err) {
      console.error('Contribution delete failed:', err);
      addToast(t.toastDeleteError, 'error');
    } finally {
      setIsDeleting(false);
    }
  }, [
    pendingContributionDelete,
    adminSession,
    contributions,
    addToast,
    t.toastRemoved,
    t.toastDeleteError,
  ]);

  const copyTextToClipboard = useCallback(
    async (text: string, successMessage: string) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          addToast(successMessage, 'success');
          return;
        }
      } catch {
        // Fallback to hidden textarea selection below
      }

      const helper = clipboardRef.current;
      if (helper) {
        helper.value = text;
        helper.classList.remove('sr-only');
        helper.select();
        helper.setSelectionRange(0, text.length);
        try {
          const copied = document.execCommand('copy');
          helper.classList.add('sr-only');
          if (copied) {
            addToast(successMessage, 'success');
            return;
          }
        } catch {
          helper.classList.add('sr-only');
        }
      }

      addToast(t.toastCopyFailed, 'error');
    },
    [addToast, t.toastCopyFailed],
  );

  const handleCopyRsvpWhatsApp = useCallback(async () => {
    const text = formatRsvpWhatsAppList(rsvps, {
      title: t.rsvpWhatsAppTitle,
      eventDate: t.whatsappEventDate,
      eventVenue: t.whatsappEventVenue,
      comingHeader: t.rsvpComingStatLabel,
      notComingHeader: t.rsvpNotComingStatLabel,
      noneYet: t.whatsappNoneYet,
    });
    await copyTextToClipboard(text, t.rsvpCopiedToast);
  }, [rsvps, t, copyTextToClipboard]);

  const handleNavigate = useCallback(
    (target: 'form' | 'rsvp') => {
      if (target === 'rsvp') {
        switchPage('rsvp');
        return;
      }

      if (activePage !== 'potluck') {
        switchPage('potluck');
      } else {
        document.getElementById('signup-form-section')?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [activePage, switchPage],
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#17211B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:rounded-lg focus:bg-[#154D32] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {t.skipToContent}
      </a>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <AdminPasscodeModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
        onAuthenticated={handleAdminAuthenticated}
      />

      <ConfirmModal
        isOpen={pendingContributionDelete !== null || pendingRsvpDelete !== null}
        personName={pendingContributionDelete?.fullName ?? pendingRsvpDelete?.fullName ?? ''}
        titleOverride={
          pendingRsvpDelete ? t.rsvpDeleteConfirmTitle(pendingRsvpDelete.fullName) : undefined
        }
        messageOverride={
          pendingRsvpDelete
            ? 'Are you sure you want to remove this RSVP entry from the attendance list?'
            : undefined
        }
        t={t}
        isDeleting={isDeleting}
        onCancel={() => {
          setPendingContributionDelete(null);
          setPendingRsvpDelete(null);
        }}
        onConfirm={
          pendingContributionDelete ? handleConfirmDeleteContribution : handleConfirmDeleteRsvp
        }
      />

      <textarea
        ref={clipboardRef}
        aria-hidden="true"
        tabIndex={-1}
        readOnly
        className="sr-only"
      />

      <TopBar
        t={t}
        activePage={activePage}
        onNavigate={handleNavigate}
      />

      {activePage === 'rsvp' ? (
        <RsvpListPage
          t={t}
          rsvps={rsvps}
          rsvpStats={rsvpStats}
          ownRsvp={ownRsvp}
          isLoading={isRsvpLoading}
          clientId={clientId}
          guestProfile={guestProfile}
          isAdmin={isAdmin}
          rsvpContacts={isAdmin ? rsvpContacts : undefined}
          isSigningIn={isSigningIn}
          authError={memberAuthError}
          onClearAuthError={() => setMemberAuthError(null)}
          numberFormat={numberFormat}
          dateFormat={dateFormat}
          onVerifyWhatsApp={handleVerifyWhatsApp}
          onSignOut={handleSwitchGuest}
          onSaveRsvp={handleSaveRsvp}
          onRequestRemoveRsvp={(entry) => setPendingRsvpDelete(entry)}
          onCopyRsvpWhatsApp={() => void handleCopyRsvpWhatsApp()}
          onBackToPotluck={() => switchPage('potluck')}
        />
      ) : (
        <>
          <CapTracker t={t} />

          <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
            {isAdmin && (
              <MembersAdminPanel
                contributions={contributions}
                rsvps={rsvps}
                contribContacts={contribContacts}
                rsvpContacts={rsvpContacts}
                blockedNumbers={blockedNumbers}
                isBlockedLoading={isBlockedLoading}
                members={groupMembers}
                isLoading={isMembersLoading}
                onBlockNumber={handleBlockNumber}
                onUnblockNumber={handleUnblockNumber}
                onImportMembers={handleImportMembers}
                onRemoveMember={handleRemoveMember}
                onDeleteGuestEntries={handleDeleteGuestEntries}
                onLockAdmin={handleLockAdmin}
              />
            )}

            <ContributionForm
              t={t}
              stats={stats}
              contributions={contributions}
              ownContributions={ownContributions}
              clientId={clientId}
              guestProfile={guestProfile}
              isAdmin={isAdmin}
              isSigningIn={isSigningIn}
              authError={memberAuthError}
              onClearAuthError={() => setMemberAuthError(null)}
              onVerifyWhatsApp={handleVerifyWhatsApp}
              onSignOut={handleSwitchGuest}
              numberFormat={numberFormat}
              rsvpComingCount={rsvpStats.comingCount}
              onOpenRsvpPage={() => switchPage('rsvp')}
              onSubmitContribution={handleSubmitContribution}
              onUpdateContribution={handleUpdateContribution}
              onRequestRemoveContribution={(entry) => setPendingContributionDelete(entry)}
              onSubmitRsvpOnly={handleSaveRsvp}
            />
          </main>
        </>
      )}

      <footer className="border-t border-[#E6E4DD] bg-white">
        <div
          className={`mx-auto flex flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-[#5A685F] sm:flex-row sm:px-6 ${
            activePage === 'rsvp' ? 'max-w-6xl' : 'max-w-3xl'
          }`}
        >
          <span>{t.footerText}</span>
          {!isAdmin ? (
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="text-xs font-medium text-[#5A685F] underline underline-offset-2 hover:text-[#154D32] cursor-pointer"
            >
              {t.authOrganizerLink}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLockAdmin}
              className="text-xs font-medium text-[#154D32] underline underline-offset-2 hover:text-[#0F3824] cursor-pointer"
            >
              Lock Admin Mode
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
