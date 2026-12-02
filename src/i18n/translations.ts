import type { CategoryId, DietaryHint, ValidationErrorKey } from '../../shared/menu.ts';

export type LocaleCode = 'en';

export interface LocaleInfo {
  code: LocaleCode;
  nativeName: string;
  englishName: string;
  dir: 'ltr';
  bcp47: string;
}

export const SUPPORTED_LOCALES: LocaleInfo[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr', bcp47: 'en-US' },
];

export interface TranslationBundle {
  skipToContent: string;
  brandTitle: string;
  navSignUp: string;
  navMenuCaps: string;
  navRoster: string;
  navRsvpList: string;
  languageLabel: string;
  heroTitle: string;
  heroSubtitle: string;
  eventDateValue: string;
  eventVenueShort: string;
  syncLive: string;
  syncReconnecting: string;
  syncOffline: string;
  totalContributions: (count: number) => string;
  riceCapLabel: string;
  soupCapLabel: string;
  varietiesFilled: string;
  capOpen: string;
  capFull: string;
  slotsRemaining: (count: number) => string;
  claimedRatio: (count: number, max: number) => string;
  limitReached: (count: number, max: number) => string;
  tabSignUp: string;
  tabRoster: string;
  formSectionPersonal: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  schoolLabel: string;
  schoolPlaceholder: string;
  graduationClassLabel: string;
  graduationClassPlaceholder: string;
  whatsappLabel: string;
  whatsappOptional: string;
  whatsappPlaceholder: string;
  contributionTypeLabel: string;
  typeFoodTitle: string;
  typeFoodDesc: string;
  typeCashTitle: string;
  typeCashDesc: string;
  cashBoxTitle: string;
  cashBoxDesc: string;
  cashAmountLabel: string;
  cashAmountHint: string;
  cashAmountPlaceholder: string;
  paymentStatusLabel: string;
  paymentPaidLabel: string;
  paymentPendingLabel: string;
  paymentModeLabel: string;
  paymentPaidBadge: string;
  paymentPendingBadge: string;
  markPaidButton: string;
  markPendingButton: string;
  dishSelectionLabel: string;
  dishSelectionRule: string;
  potluckDishesHeading: string;
  additionalsHeading: string;
  additionalsNote: string;
  claimedBy: (names: string) => string;
  lockedRiceCap: string;
  lockedSoupCap: string;
  servingQuantityLabel: string;
  servingQuantityPlaceholder: string;
  notesLabel: string;
  notesOptional: string;
  notesPlaceholder: string;
  submitButton: string;
  submittingButton: string;
  saveChangesButton: string;
  savingChangesButton: string;
  editButton: string;
  cancelEditButton: string;
  savedContributionHeading: string;
  savedContributionCountHint: (count: number) => string;
  editingBannerTitle: string;
  requiredMark: string;
  rosterHeading: string;
  rosterSubheading: string;
  searchPlaceholder: string;
  filterAll: string;
  filterFood: string;
  filterCash: string;
  copyWhatsApp: string;
  copyInvite: string;
  organizerModeOn: string;
  organizerModeOff: string;
  foodContributorsHeading: string;
  cashContributorsHeading: string;
  emptyFoodRoster: string;
  emptyCashRoster: string;
  emptySearchResults: string;
  clearSearch: string;
  drinksAndServiceTag: string;
  notePrefix: string;
  removeButton: string;
  removeAriaLabel: (name: string) => string;
  confirmTitle: (name: string) => string;
  confirmMessage: string;
  confirmCancel: string;
  confirmRemove: string;
  toastSaved: (name: string) => string;
  toastUpdated: (name: string) => string;
  toastRemoved: string;
  toastCopied: string;
  toastInviteCopied: string;
  toastCopyFailed: string;
  toastFormError: string;
  toastLoadError: string;
  toastDeleteError: string;
  toastPaymentUpdated: (name: string, status: string) => string;
  toastPaymentError: string;
  loadingRoster: string;
  footerText: string;
  whatsappTitle: string;
  whatsappEventDate: string;
  whatsappEventVenue: string;
  whatsappRiceLabel: string;
  whatsappSoupLabel: string;
  whatsappFoodHeader: string;
  whatsappCashHeader: string;
  whatsappNoneYet: string;
  whatsappInviteMessage: (appUrl: string) => string;
  authSignIn: string;
  authSignOut: string;
  authSigningIn: string;
  authBannerTitle: string;
  authBannerDesc: string;
  authSignedInAs: (label: string) => string;
  authSubmitPrompt: string;
  authPhoneLabel: string;
  authPhonePlaceholder: string;
  authVerifyButton: string;
  authVerifying: string;
  authOrganizerLink: string;
  authVerifiedMemberBadge: string;
  authMemberErrorInvalidPhone: string;
  authMemberErrorBlocked: string;
  authMemberErrorNotFound: string;
  authMemberErrorInactive: string;
  authMemberErrorAnonymousDisabled: string;
  authMemberErrorGeneric: string;
  authSignedInSuccessToast: (label: string) => string;
  organizerVerifiedBadge: string;
  organizerLockedTooltip: string;
  organizerDeniedToast: string;
  organizerAuthRequiredToast: string;
  yourEntryBadge: string;
  loadSampleRoster: string;
  sampleRosterLoadedToast: string;
  authErrorToast: string;
  rsvpButtonLabel: (comingCount: number) => string;
  rsvpShortButtonLabel: string;
  rsvpAttendanceLabel: string;
  rsvpComingTitle: string;
  rsvpComingDesc: string;
  rsvpNotComingTitle: string;
  rsvpNotComingDesc: string;
  typeRsvpOnlyTitle: string;
  typeRsvpOnlyDesc: string;
  rsvpOnlyBoxTitle: string;
  rsvpOnlyBoxDesc: string;
  rsvpSubmitOnlyButton: string;
  rsvpPageHeading: string;
  rsvpPageSubheading: string;
  rsvpOpenForAllNote: string;
  backToPotluckButton: string;
  rsvpComingStatLabel: string;
  rsvpNotComingStatLabel: string;
  rsvpTotalStatLabel: string;
  rsvpFilterComing: string;
  rsvpFilterNotComing: string;
  rsvpFilterAll: string;
  rsvpSearchPlaceholder: string;
  rsvpCopyWhatsApp: string;
  rsvpWhatsAppTitle: string;
  rsvpEmptyComing: string;
  rsvpEmptyNotComing: string;
  rsvpEmptySearch: string;
  rsvpQuickCardTitle: string;
  rsvpQuickCardSubtitle: string;
  rsvpUpdateButton: string;
  rsvpSaveButton: string;
  rsvpSignInPrompt: string;
  rsvpNotesPlaceholder: string;
  rsvpComingBadge: string;
  rsvpNotComingBadge: string;
  rsvpSavedToast: (name: string, coming: boolean) => string;
  rsvpDeletedToast: string;
  rsvpCopiedToast: string;
  rsvpSaveErrorToast: string;
  rsvpDeleteConfirmTitle: (name: string) => string;
  rsvpLoadingText: string;
  categories: Record<CategoryId, { title: string; limitNote: string }>;
  dietary: Record<DietaryHint, string>;
  errors: Record<ValidationErrorKey, string>;
  dishes: Record<string, string>;
}

export const TRANSLATIONS: Record<LocaleCode, TranslationBundle> = {
  en: {
    skipToContent: 'Skip to main content',
    brandTitle: 'Team Taraba Potluck',
    navSignUp: 'Sign Up',
    navMenuCaps: 'Dish Limits',
    navRoster: 'RSVP List',
    navRsvpList: 'RSVP List',
    languageLabel: 'Language',
    heroTitle: 'Team Taraba River December Thanksgiving (Potluck) Hangout',
    heroSubtitle:
      'Pick a potluck dish below (up to 3 Rice and 6 Soup varieties), chip in ₦5,000 and above for drinks at the venue, add optional snacks, or simply let us know if you are coming.',
    eventDateValue: 'Sunday 6th Dec 2026 · 1:00 PM prompt',
    eventVenueShort:
      'Monsayegh Restaurant & Bar, Road 1, Plot 3, Presidential Estate, Port Harcourt',
    syncLive: 'Live updates on',
    syncReconnecting: 'Connecting...',
    syncOffline: 'Offline',
    totalContributions: (count) => (count === 1 ? '1 sign-up' : `${count} sign-ups`),
    riceCapLabel: 'Rice Cap',
    soupCapLabel: 'Soup Cap',
    varietiesFilled: 'varieties filled',
    capOpen: 'Open',
    capFull: 'Full',
    slotsRemaining: (count) => `${count} left`,
    claimedRatio: (count, max) => `${count} of ${max} claimed`,
    limitReached: (count, max) => `Limit reached (${count}/${max})`,
    tabSignUp: 'Sign Up Form',
    tabRoster: 'Live Roster',
    formSectionPersonal: '1. Your Name & Attendance',
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'Enter your full name',
    schoolLabel: 'Unity School',
    schoolPlaceholder: 'Select your Unity School...',
    graduationClassLabel: 'Graduation Class',
    graduationClassPlaceholder: 'Select class year...',
    whatsappLabel: 'Team Taraba WhatsApp Number',
    whatsappOptional: 'Required for organizer confirmation — blocked numbers cannot submit',
    whatsappPlaceholder: 'e.g. 0803 123 4567',
    contributionTypeLabel: '2. How would you like to join in?',
    typeFoodTitle: 'Bringing food',
    typeFoodDesc: 'Pick one or more dishes',
    typeCashTitle: 'Cash for drinks',
    typeCashDesc: '₦5,000 and above for drinks at the venue',
    cashBoxTitle: 'Cash Contribution Details',
    cashBoxDesc:
      'Chip in ₦5,000 and above for drinks at the venue. Enter your amount, let us know if you have already paid, and choose your payment mode.',
    cashAmountLabel: 'Contribution Amount (₦)',
    cashAmountHint: 'Minimum cash contribution: ₦5,000 and above',
    cashAmountPlaceholder: 'e.g. 5000',
    paymentStatusLabel: 'Have you made the payment?',
    paymentPaidLabel: 'Payment made (Paid)',
    paymentPendingLabel: 'Not yet paid (Pledged)',
    paymentModeLabel: 'Payment mode',
    paymentPaidBadge: 'Paid',
    paymentPendingBadge: 'Pending',
    markPaidButton: 'Mark Paid',
    markPendingButton: 'Mark Pending',
    dishSelectionLabel: 'Select the dish you are bringing',
    dishSelectionRule: 'Rice max 3 varieties total · Soup max 6 varieties total · Other potluck categories open.',
    potluckDishesHeading: 'Potluck Dish List',
    additionalsHeading: 'Additionals (Not part of the potluck list)',
    additionalsNote:
      'Optional snacks & sweets — extra treats you can bring alongside or on their own.',
    claimedBy: (names) => `Claimed by ${names}`,
    lockedRiceCap: 'Rice variety cap reached',
    lockedSoupCap: 'Soup variety cap reached',
    servingQuantityLabel: 'Quantity / How many people will it serve?',
    servingQuantityPlaceholder: 'e.g. Serves 10 guests',
    notesLabel: 'Any notes?',
    notesOptional: 'Optional',
    notesPlaceholder: 'Do you have any allergy? Spice level, arrival time, or extra details...',
    submitButton: 'Submit Contribution',
    submittingButton: 'Saving contribution...',
    saveChangesButton: 'Save Changes',
    savingChangesButton: 'Saving changes...',
    editButton: 'Edit',
    cancelEditButton: 'Cancel edit',
    savedContributionHeading: 'Your Saved Contribution',
    savedContributionCountHint: (count) =>
      count === 1
        ? 'You can edit your saved dish, quantity, payment, or details anytime.'
        : 'You can edit any of your saved contributions anytime.',
    editingBannerTitle: 'Editing your saved contribution',
    requiredMark: '*',
    rosterHeading: 'Live Hangout Roster',
    rosterSubheading: 'Updates across all guests in real time',
    searchPlaceholder: 'Search guest or dish...',
    filterAll: 'All',
    filterFood: 'Food',
    filterCash: 'Cash',
    copyWhatsApp: 'Copy for WhatsApp',
    copyInvite: 'Copy WhatsApp Invite',
    organizerModeOn: 'Organizer Mode: On',
    organizerModeOff: 'Organizer Mode: Off',
    foodContributorsHeading: 'Food Contributors',
    cashContributorsHeading: 'Cash for Drinks & Service',
    emptyFoodRoster: 'No dishes claimed yet. Be the first to pick a dish!',
    emptyCashRoster: 'No cash pledges logged yet.',
    emptySearchResults: 'No contributions match your search.',
    clearSearch: 'Clear search',
    drinksAndServiceTag: 'Drinks & Service',
    notePrefix: 'Note:',
    removeButton: 'Remove',
    removeAriaLabel: (name) => `Remove ${name}`,
    confirmTitle: (name) => `Remove ${name}?`,
    confirmMessage:
      'Are you sure you want to remove this contribution? Any locked dish slots claimed by this entry will reopen immediately.',
    confirmCancel: 'Cancel',
    confirmRemove: 'Yes, Remove',
    toastSaved: (name) => `Thank you, ${name}! Your contribution is live.`,
    toastUpdated: (name) => `Updated! ${name}, your contribution changes are live.`,
    toastRemoved: 'Entry removed successfully.',
    toastCopied: 'Roster copied and ready to paste into WhatsApp.',
    toastInviteCopied: 'WhatsApp group invite copied and ready to paste.',
    toastCopyFailed: 'Unable to copy automatically. Please copy from the list.',
    toastFormError: 'Please review the highlighted fields before submitting.',
    toastLoadError: 'Could not load contributions. Please refresh.',
    toastDeleteError: 'Could not remove entry. Please try again.',
    toastPaymentUpdated: (name, status) => `Updated ${name}'s payment status to ${status}.`,
    toastPaymentError: 'Could not update payment status. Please try again.',
    loadingRoster: 'Loading live contributions...',
    footerText: 'copyright Xtratex LTD for Team Taraba 2026',
    whatsappTitle: 'TEAM TARABA RIVER DECEMBER THANKSGIVING (POTLUCK) HANGOUT – ROSTER',
    whatsappEventDate: 'Sunday 6th Dec 2026 · 1:00 PM prompt',
    whatsappEventVenue:
      'Monsayegh Restaurant & Bar, Road 1, Plot 3, Presidential Estate, Port Harcourt – a warm, welcoming space perfect for our Team Taraba River December Thanksgiving (Potluck) Hangout.',
    whatsappRiceLabel: 'Rice Varieties',
    whatsappSoupLabel: 'Soup Varieties',
    whatsappFoodHeader: 'FOOD CONTRIBUTORS:',
    whatsappCashHeader: 'CASH FOR DRINKS:',
    whatsappNoneYet: 'None yet',
    whatsappInviteMessage: (appUrl) =>
      [
        '*TEAM TARABA RIVER DECEMBER THANKSGIVING (POTLUCK) HANGOUT*',
        '',
        'After an arduous year across Nigeria, it is time to pause, breathe, and give thanks together as family.',
        '',
        'More than a meal, this is our family table—a warm gathering to celebrate love, togetherness, unity, and trust as we share unhurried time as one. Come enjoy good food, memorable music, laughter, stories, and memories nobody will want to miss.',
        '',
        '*Date & Time:* Sunday 6th Dec 2026 · 1:00 PM prompt',
        '*Venue:* Monsayegh Restaurant & Bar, Road 1, Plot 3, Presidential Estate, Port Harcourt – a warm, welcoming space perfect for our Team Taraba River December Thanksgiving (Potluck) Hangout.',
        '',
        'Confirm your attendance (RSVP), pick a dish from the heart, or chip in ₦5,000 and above towards drinks bought at the venue:',
        appUrl,
      ].join('\n'),
    authSignIn: 'Continue',
    authSignOut: 'Switch Number',
    authSigningIn: 'Checking...',
    authBannerTitle: 'Enter your WhatsApp number in the form below',
    authBannerDesc:
      'Anyone can register directly with their WhatsApp number unless blocked by an admin.',
    authSignedInAs: (label) => `Guest: ${label}`,
    authSubmitPrompt: 'Submit Contribution',
    authPhoneLabel: 'Team Taraba WhatsApp Phone Number',
    authPhonePlaceholder: 'e.g. 0803 123 4567 or +234 803 123 4567',
    authVerifyButton: 'Continue',
    authVerifying: 'Checking number...',
    authOrganizerLink: 'Admin: Guests & Blocklist',
    authVerifiedMemberBadge: 'WhatsApp Number Saved',
    authMemberErrorInvalidPhone:
      'Enter a valid WhatsApp phone number (e.g. 0803 123 4567 or +234 803 123 4567).',
    authMemberErrorBlocked:
      'This phone number has been blocked by the admin and cannot register or submit.',
    authMemberErrorNotFound:
      'This phone number could not be verified.',
    authMemberErrorInactive:
      'This member entry is currently inactive. Please contact an admin.',
    authMemberErrorAnonymousDisabled:
      'Unable to check this phone number right now. Please try again.',
    authMemberErrorGeneric: 'Unable to check your WhatsApp number right now. Please try again.',
    authSignedInSuccessToast: (label) => `Welcome, ${label}! You are ready to submit.`,
    organizerVerifiedBadge: 'Admin Unlocked',
    organizerLockedTooltip: 'Requires admin passcode',
    organizerDeniedToast: 'Incorrect admin passcode. Please try again.',
    organizerAuthRequiredToast: 'Please unlock Admin mode with the admin passcode first.',
    yourEntryBadge: 'Your entry',
    loadSampleRoster: 'Load Sample Roster',
    sampleRosterLoadedToast: 'Sample potluck roster loaded.',
    authErrorToast: 'Admin unlock failed. Please try again.',
    rsvpButtonLabel: (comingCount) => `View RSVP List (${comingCount} coming)`,
    rsvpShortButtonLabel: 'RSVP List',
    rsvpAttendanceLabel: 'Are you coming?',
    rsvpComingTitle: "Yes, I'm coming",
    rsvpComingDesc: 'Count me in',
    rsvpNotComingTitle: "No, I can't make it",
    rsvpNotComingDesc: 'Mark me as not coming',
    typeRsvpOnlyTitle: 'Just RSVP',
    typeRsvpOnlyDesc: 'Confirm coming or not (no dish yet)',
    rsvpOnlyBoxTitle: 'Ready to RSVP!',
    rsvpOnlyBoxDesc:
      'Click the button below to add your name and attendance to the open RSVP List.',
    rsvpSubmitOnlyButton: 'Confirm RSVP',
    rsvpPageHeading: "Who's Coming (RSVP List)",
    rsvpPageSubheading:
      'Open for everyone to see who is coming and help us plan seats, food, and drinks.',
    rsvpOpenForAllNote: 'Open for all team members',
    backToPotluckButton: 'Back to Sign Up',
    rsvpComingStatLabel: 'Coming',
    rsvpNotComingStatLabel: 'Not Coming',
    rsvpTotalStatLabel: 'Total',
    rsvpFilterComing: 'Coming',
    rsvpFilterNotComing: 'Not Coming',
    rsvpFilterAll: 'All',
    rsvpSearchPlaceholder: 'Search by name...',
    rsvpCopyWhatsApp: 'Copy List for WhatsApp',
    rsvpWhatsAppTitle: 'TEAM TARABA RIVER DECEMBER THANKSGIVING (POTLUCK) HANGOUT – RSVP LIST',
    rsvpEmptyComing: 'Nobody has RSVP’d as coming yet. Be the first!',
    rsvpEmptyNotComing: 'Nobody has marked not coming.',
    rsvpEmptySearch: 'No names match your search.',
    rsvpQuickCardTitle: 'Update Your RSVP',
    rsvpQuickCardSubtitle: 'Pick Coming or Not Coming below.',
    rsvpUpdateButton: 'Update RSVP',
    rsvpSaveButton: 'Save RSVP',
    rsvpSignInPrompt: 'Enter your WhatsApp number so the admin can confirm attendance if needed.',
    rsvpNotesPlaceholder: 'Optional note (e.g. arriving at 1 PM)...',
    rsvpComingBadge: 'Coming',
    rsvpNotComingBadge: 'Not Coming',
    rsvpSavedToast: (name, coming) =>
      coming
        ? `Great, ${name}! You're on the Coming list.`
        : `Got it, ${name}. Your RSVP is saved.`,
    rsvpDeletedToast: 'RSVP removed.',
    rsvpCopiedToast: 'RSVP list copied for WhatsApp.',
    rsvpSaveErrorToast: 'Could not save your RSVP. Please try again.',
    rsvpDeleteConfirmTitle: (name) => `Remove RSVP for ${name}?`,
    rsvpLoadingText: 'Loading RSVP list...',
    categories: {
      rice: { title: 'Rice', limitNote: 'Max 3 varieties' },
      soup: { title: 'Soup', limitNote: 'Max 6 varieties' },
      swallows: { title: 'Swallows', limitNote: 'Open' },
      beans: { title: 'Beans', limitNote: 'Open' },
      yam: { title: 'Yam', limitNote: 'Open' },
      peppersoup: { title: 'Peppersoup', limitNote: 'Open' },
      snacks: { title: 'Snacks and Sweets', limitNote: 'Open' },
    },
    dietary: {
      vegetarian: 'Plant-based',
      seafood: 'Seafood',
      meat: 'Meat',
      nuts: 'Nuts/Seeds',
      gluten: 'Gluten',
    },
    errors: {
      fullNameRequired: 'Please enter your full name.',
      fullNameTooLong: 'Full name must be 120 characters or fewer.',
      schoolRequired: 'Please select your Unity School.',
      schoolInvalid: 'Please select a valid Unity School from the list.',
      graduationClassRequired: 'Please select your graduation class year.',
      graduationClassInvalid: 'Please select a valid graduation class year.',
      whatsappTooLong: 'Phone number must be 40 characters or fewer.',
      invalidContributionType: 'Please choose a valid contribution type.',
      dishesRequired: 'Please select at least one dish you are bringing.',
      invalidDish: 'One or more selected dishes are invalid.',
      servingQuantityRequired: 'Please state roughly how many people your dish will serve.',
      servingQuantityTooLong: 'Serving quantity must be 120 characters or fewer.',
      cashAmountRequired: 'Please enter a cash amount (minimum ₦5,000).',
      cashAmountTooLow: 'Cash contribution cannot be less than ₦5,000.',
      cashAmountTooHigh: 'Cash contribution must be ₦10,000,000 or less.',
      notesTooLong: 'Notes must be 500 characters or fewer.',
      riceCapExceeded: 'Another guest just claimed the last Rice variety slot.',
      soupCapExceeded: 'Another guest just claimed the last Soup variety slot.',
      invalidPaymentStatus: 'Please indicate whether payment has been made.',
      invalidPaymentMode: 'Please select a valid payment mode.',
    },
    dishes: {
      'White rice & stew': 'White rice & stew',
      'Jollof rice': 'Jollof rice',
      'Fried rice': 'Fried rice',
      'Coconut rice': 'Coconut rice',
      Egusi: 'Egusi',
      'Oha (Ụha)': 'Oha (Ụha)',
      Bitterleaf: 'Bitterleaf',
      'White soup': 'White soup',
      'Native soup': 'Native soup',
      'Groundnut soup': 'Groundnut soup',
      'Owo / Banga': 'Owo / Banga',
      'Fisherman soup': 'Fisherman soup',
      Okro: 'Okro',
      Ogbono: 'Ogbono',
      Atama: 'Atama',
      'Ukazi/Afang soup': 'Ukazi/Afang soup',
      Fufu: 'Fufu',
      'Garri (Eba)': 'Garri (Eba)',
      Semovita: 'Semovita',
      'Pounded yam': 'Pounded yam',
      Starch: 'Starch',
      'Rice and beans': 'Rice and beans',
      'Beans jollof': 'Beans jollof',
      'Beans & stew': 'Beans & stew',
      'Moi moi': 'Moi moi',
      Akara: 'Akara',
      'Yam pottage': 'Yam pottage',
      'Yam & stew': 'Yam & stew',
      'Fish peppersoup': 'Fish peppersoup',
      'Beef peppersoup': 'Beef peppersoup',
      'Goat meat peppersoup': 'Goat meat peppersoup',
      'Bushmeat peppersoup': 'Bushmeat peppersoup',
      Burgers: 'Burgers',
      'Meat pie': 'Meat pie',
      'Chin-chin': 'Chin-chin',
      Chips: 'Chips',
      Groundnuts: 'Groundnuts',
      Cake: 'Cake',
      Shawarma: 'Shawarma',
      'Ice cream': 'Ice cream',
      'Fish pie': 'Fish pie',
      'Cashew nuts': 'Cashew nuts',
    },
  },
};

export function getLocaleInfo(): LocaleInfo {
  return SUPPORTED_LOCALES[0];
}
