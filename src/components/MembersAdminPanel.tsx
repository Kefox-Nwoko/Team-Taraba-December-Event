import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Ban,
  CalendarCheck,
  CalendarX,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Lock,
  Phone,
  PhoneCall,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import {
  extractMembersFromText,
  hashPhoneNumber,
  normalizePhoneNumber,
  type BlockedNumber,
  type ExtractedMember,
  type GroupMember,
} from '../../shared/members.ts';
import type { Contribution } from '../../shared/menu.ts';
import type { RsvpEntry } from '../../shared/rsvp.ts';

interface MembersAdminPanelProps {
  contributions: Contribution[];
  rsvps: RsvpEntry[];
  contribContacts: Record<string, string>;
  rsvpContacts: Record<string, string>;
  blockedNumbers: BlockedNumber[];
  isBlockedLoading: boolean;
  members: GroupMember[];
  isLoading: boolean;
  onBlockNumber: (input: {
    phoneNumber: string;
    displayName?: string;
    reason?: string;
  }) => Promise<boolean>;
  onUnblockNumber: (blocked: BlockedNumber) => Promise<boolean>;
  onImportMembers: (
    entries: ExtractedMember[],
    source: 'extracted' | 'manual',
  ) => Promise<{ addedCount: number; updatedCount: number } | null>;
  onRemoveMember: (member: GroupMember) => Promise<boolean>;
  onDeleteGuestEntries: (input: {
    contributionIds: string[];
    rsvpIds: string[];
    fullName: string;
  }) => Promise<boolean>;
  onLockAdmin: () => void;
}

type AdminTab = 'guests' | 'blocked' | 'reference';
type GuestAttendanceFilter = 'all' | 'coming' | 'not_coming';

interface RegisteredGuestRow {
  key: string;
  fullName: string;
  school: string;
  graduationClass: string;
  rawPhone: string;
  normalizedPhone: string | null;
  attendingStatus: 'coming' | 'not_coming';
  sources: string[];
  contributionIds: string[];
  rsvpIds: string[];
  createdAtMs: number;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function MembersAdminPanel({
  contributions,
  rsvps,
  contribContacts,
  rsvpContacts,
  blockedNumbers,
  isBlockedLoading,
  members,
  isLoading,
  onBlockNumber,
  onUnblockNumber,
  onImportMembers,
  onRemoveMember,
  onDeleteGuestEntries,
  onLockAdmin,
}: MembersAdminPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('guests');

  // Guest review state
  const [guestSearch, setGuestSearch] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<GuestAttendanceFilter>('all');
  const [phoneHashes, setPhoneHashes] = useState<Record<string, string>>({});
  const [blockingKey, setBlockingKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  // Manual block form state
  const [blockPhone, setBlockPhone] = useState('');
  const [blockName, setBlockName] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [blockError, setBlockError] = useState<string | null>(null);
  const [isBlockingManual, setIsBlockingManual] = useState(false);

  // Optional WhatsApp reference list state
  const [rawImportText, setRawImportText] = useState('');
  const [singleName, setSingleName] = useState('');
  const [singlePhone, setSinglePhone] = useState('');
  const [singleError, setSingleError] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [removingHash, setRemovingHash] = useState<string | null>(null);

  const blockedByHash = useMemo(() => {
    const map = new Map<string, BlockedNumber>();
    for (const item of blockedNumbers) {
      map.set(item.phoneHash, item);
    }
    return map;
  }, [blockedNumbers]);

  const referenceByHash = useMemo(() => {
    const map = new Map<string, GroupMember>();
    for (const m of members) {
      if (m.active) map.set(m.phoneHash, m);
    }
    return map;
  }, [members]);

  const registeredGuests = useMemo<RegisteredGuestRow[]>(() => {
    const byKey = new Map<string, RegisteredGuestRow>();

    const upsert = (row: {
      key: string;
      fullName: string;
      school?: string;
      graduationClass?: string;
      rawPhone: string;
      attendingStatus: 'coming' | 'not_coming';
      sourceLabel: string;
      contributionId?: string;
      rsvpId?: string;
      createdAtMs: number;
    }) => {
      const normalizedPhone = row.rawPhone ? normalizePhoneNumber(row.rawPhone) : null;
      const dedupeKey = normalizedPhone
        ? `phone:${normalizedPhone}`
        : `entry:${row.key}`;
      const existing = byKey.get(dedupeKey);
      if (existing) {
        if (!existing.sources.includes(row.sourceLabel)) {
          existing.sources.push(row.sourceLabel);
        }
        if (row.contributionId && !existing.contributionIds.includes(row.contributionId)) {
          existing.contributionIds.push(row.contributionId);
          existing.attendingStatus = 'coming';
        }
        if (row.rsvpId && !existing.rsvpIds.includes(row.rsvpId)) {
          existing.rsvpIds.push(row.rsvpId);
          if (existing.contributionIds.length === 0) {
            existing.attendingStatus = row.attendingStatus;
          }
        }
        if (!existing.school && row.school) existing.school = row.school;
        if (!existing.graduationClass && row.graduationClass) {
          existing.graduationClass = row.graduationClass;
        }
        if (!existing.rawPhone && row.rawPhone) existing.rawPhone = row.rawPhone;
        if (!existing.normalizedPhone && normalizedPhone) existing.normalizedPhone = normalizedPhone;
        return;
      }

      byKey.set(dedupeKey, {
        key: dedupeKey,
        fullName: row.fullName,
        school: row.school || '',
        graduationClass: row.graduationClass || '',
        rawPhone: row.rawPhone,
        normalizedPhone,
        attendingStatus: row.attendingStatus,
        sources: [row.sourceLabel],
        contributionIds: row.contributionId ? [row.contributionId] : [],
        rsvpIds: row.rsvpId ? [row.rsvpId] : [],
        createdAtMs: row.createdAtMs,
      });
    };

    for (const c of contributions) {
      const foodLabel =
        c.contributionType === 'Bringing food'
          ? `Food: ${c.dishes.join(', ')}`
          : `Cash: ₦${c.cashAmount ?? 5000}`;
      upsert({
        key: `c-${c.id}`,
        fullName: c.fullName,
        school: c.school,
        graduationClass: c.graduationClass,
        rawPhone: contribContacts[c.id] || '',
        attendingStatus: 'coming',
        sourceLabel: foodLabel,
        contributionId: c.id,
        createdAtMs: c.createdAtMs,
      });
    }

    for (const r of rsvps) {
      upsert({
        key: `r-${r.id}`,
        fullName: r.fullName,
        school: r.school,
        graduationClass: r.graduationClass,
        rawPhone: rsvpContacts[r.id] || '',
        attendingStatus: r.attendingStatus,
        sourceLabel: r.attendingStatus === 'coming' ? 'RSVP: Coming' : 'RSVP: Not Coming',
        rsvpId: r.id,
        createdAtMs: r.createdAtMs,
      });
    }

    return Array.from(byKey.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [contributions, rsvps, contribContacts, rsvpContacts]);

  useEffect(() => {
    let active = true;
    const uniqueNormalized = Array.from(
      new Set(
        registeredGuests
          .map((g) => g.normalizedPhone)
          .filter((p): p is string => Boolean(p)),
      ),
    );
    if (uniqueNormalized.length === 0) return;

    void Promise.all(
      uniqueNormalized.map(async (phone) => [phone, await hashPhoneNumber(phone)] as const),
    ).then((pairs) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [phone, hash] of pairs) {
        next[phone] = hash;
      }
      setPhoneHashes(next);
    });

    return () => {
      active = false;
    };
  }, [registeredGuests]);

  const comingGuestsCount = useMemo(
    () => registeredGuests.filter((g) => g.attendingStatus === 'coming').length,
    [registeredGuests],
  );
  const notComingGuestsCount = useMemo(
    () => registeredGuests.filter((g) => g.attendingStatus === 'not_coming').length,
    [registeredGuests],
  );

  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return registeredGuests.filter((g) => {
      if (attendanceFilter !== 'all' && g.attendingStatus !== attendanceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        g.fullName.toLowerCase().includes(q) ||
        g.school.toLowerCase().includes(q) ||
        g.graduationClass.toLowerCase().includes(q) ||
        g.rawPhone.toLowerCase().includes(q) ||
        (g.normalizedPhone ?? '').toLowerCase().includes(q)
      );
    });
  }, [registeredGuests, guestSearch, attendanceFilter]);

  const parsedPreview = useMemo(
    () => extractMembersFromText(rawImportText),
    [rawImportText],
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.phoneNumber.toLowerCase().includes(q),
    );
  }, [members, searchQuery]);

  const handleManualBlockSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBlockError(null);
    const normalized = normalizePhoneNumber(blockPhone);
    if (!normalized) {
      setBlockError('Enter a valid WhatsApp phone number (e.g. 0803 123 4567 or +2348031234567).');
      return;
    }

    setIsBlockingManual(true);
    try {
      const ok = await onBlockNumber({
        phoneNumber: normalized,
        displayName: blockName.trim(),
        reason: blockReason.trim() || 'Could not verify identity by phone',
      });
      if (ok) {
        setBlockPhone('');
        setBlockName('');
        setBlockReason('');
      }
    } finally {
      setIsBlockingManual(false);
    }
  };

  const handleBlockGuest = async (guest: RegisteredGuestRow) => {
    if (!guest.rawPhone) return;
    setBlockingKey(guest.key);
    try {
      await onBlockNumber({
        phoneNumber: guest.normalizedPhone ?? guest.rawPhone,
        displayName: guest.fullName,
        reason: `Flagged during phone check (${guest.school || 'Unity School'})`,
      });
    } finally {
      setBlockingKey(null);
    }
  };

  const handleUnblock = async (blocked: BlockedNumber) => {
    setBlockingKey(blocked.phoneHash);
    try {
      await onUnblockNumber(blocked);
    } finally {
      setBlockingKey(null);
    }
  };

  const handleDeleteGuest = async (guest: RegisteredGuestRow) => {
    setDeletingKey(guest.key);
    try {
      await onDeleteGuestEntries({
        contributionIds: guest.contributionIds,
        rsvpIds: guest.rsvpIds,
        fullName: guest.fullName,
      });
    } finally {
      setDeletingKey(null);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractError(null);
    try {
      const text = await file.text();
      setRawImportText((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
    } catch {
      setExtractError('Unable to read the selected file. Please try pasting the text directly.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExtractAndSave = async () => {
    setExtractError(null);
    if (parsedPreview.length === 0) {
      setExtractError(
        'No valid WhatsApp phone numbers found in the uploaded file or pasted text.',
      );
      return;
    }

    setIsImporting(true);
    try {
      const result = await onImportMembers(parsedPreview, 'extracted');
      if (result) {
        setRawImportText('');
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleAddSingle = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSingleError(null);
    const normalized = normalizePhoneNumber(singlePhone);
    if (!normalized) {
      setSingleError('Enter a valid WhatsApp phone number (e.g. 0803 123 4567 or +2348031234567).');
      return;
    }

    setIsImporting(true);
    try {
      const result = await onImportMembers(
        [{ phoneNumber: normalized, displayName: singleName.trim() }],
        'manual',
      );
      if (result) {
        setSingleName('');
        setSinglePhone('');
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['Display Name', 'WhatsApp Phone', 'Active', 'Source'].join(',');
    const rows = members.map((m) =>
      [
        escapeCsvCell(m.displayName || ''),
        escapeCsvCell(m.phoneNumber),
        escapeCsvCell(m.active ? 'true' : 'false'),
        escapeCsvCell(m.source),
      ].join(','),
    );
    triggerFileDownload(
      'team-taraba-reference-list.csv',
      [header, ...rows].join('\n'),
      'text/csv;charset=utf-8',
    );
  };

  const handleExportJson = () => {
    const payload = members.map((m) => ({
      displayName: m.displayName,
      phoneNumber: m.phoneNumber,
      active: m.active,
      source: m.source,
    }));
    triggerFileDownload(
      'team-taraba-reference-list.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const handleRemove = async (member: GroupMember) => {
    setRemovingHash(member.phoneHash);
    try {
      await onRemoveMember(member);
    } finally {
      setRemovingHash(null);
    }
  };

  return (
    <section
      aria-labelledby="organizer-members-heading"
      className="mb-6 rounded-xl border border-[#C5DEC9] bg-white shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] bg-[#F2F7F4] px-5 py-4 rounded-t-xl">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#154D32]" aria-hidden="true" />
          <div>
            <h2
              id="organizer-members-heading"
              className="text-base font-semibold text-[#154D32]"
            >
              Admin: People Coming, Contacts &amp; Blocklist
            </h2>
            <p className="text-xs text-[#445249]">
              Confirm who is coming along with their phone contact, call to verify, or block
              non-genuine numbers so they cannot register.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLockAdmin}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D8D5CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#17211B] hover:border-[#154D32] cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lock Admin</span>
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5DEC9] bg-white px-3 py-1.5 text-xs font-semibold text-[#154D32] hover:border-[#154D32] cursor-pointer"
          >
            <span>{isExpanded ? 'Hide Manager' : 'Open Manager'}</span>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-5 p-5 sm:p-6">
          {/* Organizer Sub-navigation */}
          <div
            role="tablist"
            aria-label="Admin verification sections"
            className="grid grid-cols-1 gap-1.5 rounded-lg bg-[#F2F0EA] p-1 sm:grid-cols-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'guests'}
              onClick={() => setActiveTab('guests')}
              className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                activeTab === 'guests'
                  ? 'bg-white text-[#154D32] shadow-2xs'
                  : 'text-[#4F5E55] hover:text-[#17211B]'
              }`}
            >
              People Coming &amp; Contacts ({registeredGuests.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'blocked'}
              onClick={() => setActiveTab('blocked')}
              className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                activeTab === 'blocked'
                  ? 'bg-white text-[#991B1B] shadow-2xs'
                  : 'text-[#4F5E55] hover:text-[#17211B]'
              }`}
            >
              Blocked Numbers ({blockedNumbers.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reference'}
              onClick={() => setActiveTab('reference')}
              className={`min-h-[40px] rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                activeTab === 'reference'
                  ? 'bg-white text-[#17211B] shadow-2xs'
                  : 'text-[#4F5E55] hover:text-[#17211B]'
              }`}
            >
              Optional Group Reference ({members.length})
            </button>
          </div>

          {/* Tab 1: Registered Guests + Call & Block */}
          {activeTab === 'guests' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <label htmlFor="guest-review-search" className="sr-only">
                    Search registered guests by name, school, class, or phone
                  </label>
                  <Search
                    className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7970]"
                    aria-hidden="true"
                  />
                  <input
                    id="guest-review-search"
                    type="search"
                    value={guestSearch}
                    onChange={(e) => setGuestSearch(e.target.value)}
                    placeholder="Search by name, Unity school, class year, or phone..."
                    className="min-h-[42px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] ps-9 pe-3 py-2 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-[#154D32]"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Filter guests by attendance"
                  className="grid grid-cols-3 gap-1 rounded-lg bg-[#F2F0EA] p-1 shrink-0"
                >
                  {(
                    [
                      { key: 'all', label: `All (${registeredGuests.length})` },
                      { key: 'coming', label: `Coming (${comingGuestsCount})` },
                      { key: 'not_coming', label: `Not Coming (${notComingGuestsCount})` },
                    ] as const
                  ).map((item) => {
                    const active = attendanceFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setAttendanceFilter(item.key)}
                        className={`min-h-[36px] rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'bg-white text-[#154D32] shadow-2xs'
                            : 'text-[#4F5E55] hover:text-[#17211B]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredGuests.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#D8D5CC] bg-[#FAF9F6] p-5 text-center text-xs text-[#5A685F]">
                  {registeredGuests.length === 0
                    ? 'No guests have registered yet.'
                    : 'No registered guests match your filter.'}
                </div>
              ) : (
                <ul className="max-h-96 divide-y divide-[#EFECE6] overflow-y-auto rounded-lg border border-[#E6E4DD]">
                  {filteredGuests.map((guest) => {
                    const hash = guest.normalizedPhone
                      ? phoneHashes[guest.normalizedPhone]
                      : undefined;
                    const blockedEntry = hash ? blockedByHash.get(hash) : undefined;
                    const referenceMatch = hash ? referenceByHash.get(hash) : undefined;
                    const hasReferenceList = members.length > 0;
                    const isComing = guest.attendingStatus === 'coming';

                    return (
                      <li
                        key={guest.key}
                        className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                          blockedEntry ? 'bg-[#FEF2F2]/60' : 'bg-white'
                        }`}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#17211B]">{guest.fullName}</p>
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                isComing
                                  ? 'border-[#C5DEC9] bg-[#EBF5EE] text-[#154D32]'
                                  : 'border-[#F3D799] bg-[#FFFBEB] text-[#92400E]'
                              }`}
                            >
                              {isComing ? (
                                <CalendarCheck className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <CalendarX className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{isComing ? 'Coming' : 'Not Coming'}</span>
                            </span>
                            {blockedEntry && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#991B1B]">
                                <Ban className="h-3 w-3" aria-hidden="true" />
                                <span>Blocked</span>
                              </span>
                            )}
                            {!blockedEntry && hasReferenceList && guest.normalizedPhone && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                  referenceMatch
                                    ? 'border-[#C5DEC9] bg-[#EBF5EE] text-[#154D32]'
                                    : 'border-[#F3D799] bg-[#FFFBEB] text-[#92400E]'
                                }`}
                              >
                                {referenceMatch ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                    <span>In Reference List</span>
                                  </>
                                ) : (
                                  <>
                                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                                    <span>Not on Reference List — Call to Confirm</span>
                                  </>
                                )}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#445249]">
                            {guest.school ? guest.school : 'School not specified'}
                            {guest.graduationClass ? ` · Class of ${guest.graduationClass}` : ''}
                            {guest.sources.length > 0 ? ` · ${guest.sources.join(' · ')}` : ''}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            {guest.rawPhone ? (
                              <a
                                href={`tel:${guest.normalizedPhone ?? guest.rawPhone}`}
                                className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#154D32] underline underline-offset-2 hover:text-[#0F3824]"
                              >
                                <PhoneCall className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>{guest.normalizedPhone ?? guest.rawPhone}</span>
                              </a>
                            ) : (
                              <span className="text-[#6B7970]">No phone number saved</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap shrink-0 items-center gap-2">
                          {guest.rawPhone &&
                            (blockedEntry ? (
                              <button
                                type="button"
                                disabled={blockingKey === blockedEntry.phoneHash}
                                onClick={() => void handleUnblock(blockedEntry)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C5DEC9] bg-white px-3 py-1.5 text-xs font-semibold text-[#154D32] hover:bg-[#F2F7F4] disabled:opacity-50 cursor-pointer"
                              >
                                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Unblock</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={blockingKey === guest.key}
                                onClick={() => void handleBlockGuest(guest)}
                                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50 cursor-pointer"
                              >
                                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {blockingKey === guest.key ? 'Blocking...' : 'Block Number'}
                                </span>
                              </button>
                            ))}

                          {(guest.contributionIds.length > 0 || guest.rsvpIds.length > 0) && (
                            <button
                              type="button"
                              disabled={deletingKey === guest.key}
                              onClick={() => void handleDeleteGuest(guest)}
                              aria-label={`Remove entry for ${guest.fullName}`}
                              title="Remove entry from list"
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#E6E4DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5A685F] hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B] disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{deletingKey === guest.key ? 'Removing...' : 'Remove'}</span>
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* Tab 2: Blocked Numbers */}
          {activeTab === 'blocked' && (
            <div className="space-y-5">
              <form
                onSubmit={handleManualBlockSubmit}
                className="space-y-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2]/50 p-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[#991B1B]">
                    Block a Phone Number
                  </h3>
                  <p className="text-xs text-[#7F1D1D]">
                    Blocked numbers cannot register, sign in, submit dishes, pledge cash, or RSVP.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label htmlFor="block-phone-input" className="sr-only">
                      WhatsApp Phone Number to Block
                    </label>
                    <input
                      id="block-phone-input"
                      type="tel"
                      required
                      value={blockPhone}
                      onChange={(e) => {
                        setBlockPhone(e.target.value);
                        if (blockError) setBlockError(null);
                      }}
                      placeholder="Phone (e.g. 0803 123 4567)"
                      className="min-h-[42px] w-full rounded-lg border border-[#D8D5CC] bg-white px-3 py-2 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:outline-2 focus:outline-[#991B1B]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="block-name-input" className="sr-only">
                      Guest Name (Optional)
                    </label>
                    <input
                      id="block-name-input"
                      type="text"
                      value={blockName}
                      onChange={(e) => setBlockName(e.target.value)}
                      placeholder="Name (optional)"
                      className="min-h-[42px] w-full rounded-lg border border-[#D8D5CC] bg-white px-3 py-2 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:outline-2 focus:outline-[#991B1B]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="block-reason-input" className="sr-only">
                      Reason (Optional)
                    </label>
                    <input
                      id="block-reason-input"
                      type="text"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="Reason (optional)"
                      className="min-h-[42px] w-full rounded-lg border border-[#D8D5CC] bg-white px-3 py-2 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:outline-2 focus:outline-[#991B1B]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={isBlockingManual}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#991B1B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{isBlockingManual ? 'Blocking...' : 'Block'}</span>
                    </button>
                  </div>
                </div>

                {blockError && (
                  <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                    {blockError}
                  </p>
                )}
              </form>

              {isBlockedLoading ? (
                <p className="py-3 text-xs text-[#5A685F]">Loading blocked numbers...</p>
              ) : blockedNumbers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#D8D5CC] bg-[#FAF9F6] p-4 text-center text-xs text-[#5A685F]">
                  No phone numbers are currently blocked.
                </div>
              ) : (
                <ul className="max-h-72 divide-y divide-[#EFECE6] overflow-y-auto rounded-lg border border-[#E6E4DD]">
                  {blockedNumbers.map((item) => (
                    <li
                      key={item.phoneHash}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-[#17211B]">
                          {item.displayName || 'Blocked Phone Number'}
                        </p>
                        <p className="inline-flex items-center gap-1 font-mono text-[#991B1B]">
                          <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{item.phoneNumber}</span>
                        </p>
                        {item.reason && (
                          <p className="text-[#5A685F]">Reason: {item.reason}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={blockingKey === item.phoneHash}
                        onClick={() => void handleUnblock(item)}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border border-[#C5DEC9] bg-[#F2F7F4] px-3 py-1 text-xs font-semibold text-[#154D32] hover:bg-[#E1EFE5] disabled:opacity-50 cursor-pointer"
                      >
                        <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Unblock</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Tab 3: Optional WhatsApp Reference List */}
          {activeTab === 'reference' && (
            <div className="space-y-5">
              <div className="space-y-3 rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#17211B]">
                      Optional WhatsApp Group Reference List
                    </h3>
                    <p className="text-xs text-[#5A685F]">
                      Upload a WhatsApp <code className="font-mono">.txt</code> chat export or{' '}
                      <code className="font-mono">.csv</code> to highlight unmatched guests for
                      follow-up calls. Registration stays open to everyone unless blocked.
                    </p>
                  </div>
                  <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#154D32] bg-white px-3 py-1.5 text-xs font-semibold text-[#154D32] hover:bg-[#154D32] hover:text-white transition-colors">
                    <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Upload .txt / .csv</span>
                    <input
                      type="file"
                      accept=".txt,.csv,.vcf,text/plain,text/csv"
                      onChange={(e) => void handleFileChange(e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <textarea
                  rows={4}
                  value={rawImportText}
                  onChange={(e) => {
                    setRawImportText(e.target.value);
                    if (extractError) setExtractError(null);
                  }}
                  placeholder="Paste WhatsApp chat export lines, e.g.&#10;12/05/2026, 09:14 - +234 803 412 8890: Good morning family&#10;Tunde Adeyemi, 0803 412 8890&#10;0809 774 1204"
                  className="w-full rounded-lg border border-[#D8D5CC] bg-white px-3.5 py-2.5 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:outline-2 focus:outline-[#154D32]"
                />

                {extractError && (
                  <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                    {extractError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#445249]">
                    <FileText className="h-3.5 w-3.5 text-[#154D32]" aria-hidden="true" />
                    <span>
                      {parsedPreview.length > 0
                        ? `Detected ${parsedPreview.length} unique phone ${
                            parsedPreview.length === 1 ? 'number' : 'numbers'
                          } ready to save`
                        : 'Paste text or upload a file to extract phone numbers'}
                    </span>
                  </p>

                  <button
                    type="button"
                    disabled={isImporting || parsedPreview.length === 0}
                    onClick={() => void handleExtractAndSave()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#154D32] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3824] disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {isImporting
                        ? 'Saving reference list...'
                        : `Extract & Save (${parsedPreview.length})`}
                    </span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={handleAddSingle}
                className="space-y-3 rounded-lg border border-[#E6E4DD] bg-white p-4"
              >
                <h3 className="text-sm font-semibold text-[#17211B]">Add Reference Number</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label htmlFor="member-add-name" className="sr-only">
                      Member Name (Optional)
                    </label>
                    <input
                      id="member-add-name"
                      type="text"
                      value={singleName}
                      onChange={(e) => setSingleName(e.target.value)}
                      placeholder="Name (optional)"
                      className="min-h-[42px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] px-3 py-2 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-[#154D32]"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label htmlFor="member-add-phone" className="sr-only">
                      WhatsApp Phone Number
                    </label>
                    <input
                      id="member-add-phone"
                      type="tel"
                      value={singlePhone}
                      onChange={(e) => {
                        setSinglePhone(e.target.value);
                        if (singleError) setSingleError(null);
                      }}
                      placeholder="WhatsApp no. (e.g. 0803 123 4567)"
                      className="min-h-[42px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] px-3 py-2 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-[#154D32]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={isImporting}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#154D32] bg-[#F2F7F4] px-3 py-2 text-xs font-semibold text-[#154D32] hover:bg-[#154D32] hover:text-white disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Add to List</span>
                    </button>
                  </div>
                </div>
                {singleError && (
                  <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                    {singleError}
                  </p>
                )}
              </form>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[200px]">
                    <label htmlFor="member-db-search" className="sr-only">
                      Search reference members
                    </label>
                    <Search
                      className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7970]"
                      aria-hidden="true"
                    />
                    <input
                      id="member-db-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search reference list by name or phone..."
                      className="min-h-[40px] w-full rounded-lg border border-[#D8D5CC] bg-[#FAF9F6] ps-9 pe-3 py-1.5 text-sm text-[#17211B] placeholder:text-[#6B7970] focus:bg-white focus:outline-2 focus:outline-[#154D32]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={members.length === 0}
                      onClick={handleExportCsv}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D8D5CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#17211B] hover:border-[#154D32] disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      disabled={members.length === 0}
                      onClick={handleExportJson}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D8D5CC] bg-white px-3 py-1.5 text-xs font-semibold text-[#17211B] hover:border-[#154D32] disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>JSON</span>
                    </button>
                  </div>
                </div>

                {isLoading ? (
                  <p className="py-3 text-xs text-[#5A685F]">Loading reference list...</p>
                ) : filteredMembers.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#D8D5CC] bg-[#FAF9F6] p-4 text-center text-xs text-[#5A685F]">
                    {members.length === 0
                      ? 'Optional: no WhatsApp reference list imported yet.'
                      : 'No reference entries match your search.'}
                  </div>
                ) : (
                  <ul className="max-h-64 divide-y divide-[#EFECE6] overflow-y-auto rounded-lg border border-[#E6E4DD]">
                    {filteredMembers.map((member) => (
                      <li
                        key={member.phoneHash}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#17211B]">
                            {member.displayName || 'Team Taraba Member'}
                          </p>
                          <p className="font-mono text-[#445249]">{member.phoneNumber}</p>
                        </div>
                        <button
                          type="button"
                          disabled={removingHash === member.phoneHash}
                          onClick={() => void handleRemove(member)}
                          aria-label={`Remove ${member.displayName || member.phoneNumber}`}
                          className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
