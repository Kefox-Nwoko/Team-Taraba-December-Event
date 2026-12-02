import { isValidGraduationClass, isValidUnitySchool } from './schools.ts';

export type RsvpStatus = 'coming' | 'not_coming';

export interface RsvpEntry {
  id: string;
  authorUid?: string;
  fullName: string;
  school?: string;
  graduationClass?: string;
  attendingStatus: RsvpStatus;
  notes: string;
  createdAtMs: number;
}

export interface RsvpInput {
  fullName: string;
  school: string;
  graduationClass: string;
  attendingStatus: RsvpStatus;
  notes?: string;
}

export type RsvpValidationErrorKey =
  | 'fullNameRequired'
  | 'fullNameTooLong'
  | 'schoolRequired'
  | 'schoolInvalid'
  | 'graduationClassRequired'
  | 'graduationClassInvalid'
  | 'invalidRsvpStatus'
  | 'rsvpNotesTooLong';

export interface RsvpValidationResult {
  valid: boolean;
  errors: RsvpValidationErrorKey[];
  sanitized?: {
    fullName: string;
    school: string;
    graduationClass: string;
    attendingStatus: RsvpStatus;
    notes: string;
  };
}

export interface RsvpStats {
  comingCount: number;
  notComingCount: number;
  totalCount: number;
}

export function rsvpDocIdForUser(uid: string): string {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  return `rsvp-${safeUid}`.slice(0, 128);
}

export function validateRsvpInput(rawInput: unknown): RsvpValidationResult {
  if (!rawInput || typeof rawInput !== 'object') {
    return { valid: false, errors: ['fullNameRequired'] };
  }

  const body = rawInput as Record<string, unknown>;
  const errors: RsvpValidationErrorKey[] = [];

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const school = typeof body.school === 'string' ? body.school.trim() : '';
  const graduationClass =
    typeof body.graduationClass === 'string' ? body.graduationClass.trim() : '';
  const attendingStatus = body.attendingStatus;
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

  if (!fullName) {
    errors.push('fullNameRequired');
  } else if (fullName.length > 120) {
    errors.push('fullNameTooLong');
  }

  if (!school) {
    errors.push('schoolRequired');
  } else if (!isValidUnitySchool(school)) {
    errors.push('schoolInvalid');
  }

  if (!graduationClass) {
    errors.push('graduationClassRequired');
  } else if (!isValidGraduationClass(graduationClass)) {
    errors.push('graduationClassInvalid');
  }

  if (attendingStatus !== 'coming' && attendingStatus !== 'not_coming') {
    errors.push('invalidRsvpStatus');
  }

  if (notes.length > 300) {
    errors.push('rsvpNotesTooLong');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      fullName,
      school,
      graduationClass,
      attendingStatus: attendingStatus as RsvpStatus,
      notes,
    },
  };
}

export function computeRsvpStats(entries: RsvpEntry[]): RsvpStats {
  let comingCount = 0;
  let notComingCount = 0;
  for (const entry of entries) {
    if (entry.attendingStatus === 'coming') {
      comingCount++;
    } else if (entry.attendingStatus === 'not_coming') {
      notComingCount++;
    }
  }
  return {
    comingCount,
    notComingCount,
    totalCount: entries.length,
  };
}

export interface RsvpWhatsAppLabels {
  title: string;
  eventDate?: string;
  eventVenue?: string;
  comingHeader: string;
  notComingHeader: string;
  noneYet: string;
}

export function formatRsvpWhatsAppList(
  entries: RsvpEntry[],
  labels: RsvpWhatsAppLabels,
): string {
  const comingEntries = entries.filter((e) => e.attendingStatus === 'coming');
  const notComingEntries = entries.filter((e) => e.attendingStatus === 'not_coming');

  const lines: string[] = [
    `*${labels.title}*`,
    ...(labels.eventDate ? [`*Date:* ${labels.eventDate}`] : []),
    ...(labels.eventVenue ? [`*Venue:* ${labels.eventVenue}`] : []),
    `${labels.comingHeader}: ${comingEntries.length} | ${labels.notComingHeader}: ${notComingEntries.length}`,
    '',
    `*${labels.comingHeader.toUpperCase()} (${comingEntries.length}):*`,
  ];

  if (comingEntries.length === 0) {
    lines.push(`_${labels.noneYet}_`);
  } else {
    comingEntries.forEach((entry, idx) => {
      const noteText = entry.notes ? ` _(${entry.notes})_` : '';
      lines.push(`${idx + 1}. *${entry.fullName}*${noteText}`);
    });
  }

  if (notComingEntries.length > 0) {
    lines.push('');
    lines.push(`*${labels.notComingHeader.toUpperCase()} (${notComingEntries.length}):*`);
    notComingEntries.forEach((entry, idx) => {
      const noteText = entry.notes ? ` _(${entry.notes})_` : '';
      lines.push(`${idx + 1}. ${entry.fullName}${noteText}`);
    });
  }

  return lines.join('\n');
}
