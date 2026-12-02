import { isValidGraduationClass, isValidUnitySchool } from './schools.ts';

export type ContributionType = 'Bringing food' | 'Cash for drinks & service';

export type CategoryId =
  | 'rice'
  | 'soup'
  | 'swallows'
  | 'beans'
  | 'yam'
  | 'peppersoup'
  | 'snacks';

export type DietaryHint = 'vegetarian' | 'seafood' | 'meat' | 'nuts' | 'gluten';

export interface DishMetadata {
  name: string;
  dietary?: DietaryHint[];
}

export interface MenuCategory {
  id: CategoryId;
  maxVarieties: number | null;
  isAdditional?: boolean;
  items: DishMetadata[];
}

export type PaymentStatus = 'paid' | 'pending';

export type PaymentMode = 'Bank Transfer' | 'Cash' | 'POS / Card' | 'Other';

export const PAYMENT_MODES: PaymentMode[] = [
  'Bank Transfer',
  'Cash',
  'POS / Card',
  'Other',
];

export interface Contribution {
  id: string;
  authorUid?: string;
  fullName: string;
  school?: string;
  graduationClass?: string;
  whatsappNumber: string;
  contributionType: ContributionType;
  dishes: string[];
  servingQuantity: string;
  cashAmount?: number;
  paymentStatus?: PaymentStatus;
  paymentMode?: PaymentMode;
  notes: string;
  createdAtMs: number;
}

export interface ContributionInput {
  fullName: string;
  school: string;
  graduationClass: string;
  whatsappNumber?: string;
  contributionType: ContributionType;
  dishes?: string[];
  servingQuantity?: string;
  cashAmount?: number | string;
  paymentStatus?: PaymentStatus;
  paymentMode?: PaymentMode;
  notes?: string;
}

export interface MenuStats {
  dishClaimers: Record<string, string[]>;
  claimedRiceVarieties: string[];
  claimedSoupVarieties: string[];
  riceCount: number;
  soupCount: number;
  riceMax: number;
  soupMax: number;
  riceFull: boolean;
  soupFull: boolean;
  foodCount: number;
  cashCount: number;
  totalCount: number;
}

export type DishLockReason = 'rice_cap' | 'soup_cap' | null;

export interface DishAvailability {
  claimers: string[];
  isClaimedBySomeone: boolean;
  isDisabled: boolean;
  lockReason: DishLockReason;
}

export type ValidationErrorKey =
  | 'fullNameRequired'
  | 'fullNameTooLong'
  | 'schoolRequired'
  | 'schoolInvalid'
  | 'graduationClassRequired'
  | 'graduationClassInvalid'
  | 'whatsappTooLong'
  | 'invalidContributionType'
  | 'dishesRequired'
  | 'invalidDish'
  | 'servingQuantityRequired'
  | 'servingQuantityTooLong'
  | 'cashAmountRequired'
  | 'cashAmountTooLow'
  | 'cashAmountTooHigh'
  | 'notesTooLong'
  | 'riceCapExceeded'
  | 'soupCapExceeded'
  | 'invalidPaymentStatus'
  | 'invalidPaymentMode';

export interface ValidationResult {
  valid: boolean;
  errors: ValidationErrorKey[];
  sanitized?: {
    fullName: string;
    school: string;
    graduationClass: string;
    whatsappNumber: string;
    contributionType: ContributionType;
    dishes: string[];
    servingQuantity: string;
    cashAmount: number;
    paymentStatus?: PaymentStatus;
    paymentMode?: PaymentMode;
    notes: string;
  };
}

export const RICE_MAX_VARIETIES = 3;
export const SOUP_MAX_VARIETIES = 6;
export const CASH_MIN_AMOUNT = 5000;
export const CASH_MAX_AMOUNT = 10_000_000;

export const MENU_CATEGORIES: MenuCategory[] = [
  {
    id: 'rice',
    maxVarieties: RICE_MAX_VARIETIES,
    items: [
      { name: 'White rice & stew' },
      { name: 'Jollof rice' },
      { name: 'Fried rice' },
      { name: 'Coconut rice' },
      { name: 'Rice and beans', dietary: ['vegetarian'] },
    ],
  },
  {
    id: 'soup',
    maxVarieties: SOUP_MAX_VARIETIES,
    items: [
      { name: 'Egusi', dietary: ['nuts'] },
      { name: 'Oha (Ụha)' },
      { name: 'Bitterleaf' },
      { name: 'White soup' },
      { name: 'Native soup', dietary: ['seafood'] },
      { name: 'Groundnut soup', dietary: ['nuts'] },
      { name: 'Owo / Banga' },
      { name: 'Fisherman soup', dietary: ['seafood'] },
      { name: 'Okro' },
      { name: 'Ogbono', dietary: ['nuts'] },
      { name: 'Atama' },
      { name: 'Ukazi/Afang soup' },
    ],
  },
  {
    id: 'swallows',
    maxVarieties: null,
    items: [
      { name: 'Fufu', dietary: ['vegetarian'] },
      { name: 'Garri (Eba)', dietary: ['vegetarian'] },
      { name: 'Semovita', dietary: ['vegetarian', 'gluten'] },
      { name: 'Pounded yam', dietary: ['vegetarian'] },
      { name: 'Starch', dietary: ['vegetarian'] },
    ],
  },
  {
    id: 'beans',
    maxVarieties: null,
    items: [
      { name: 'Beans jollof', dietary: ['vegetarian'] },
      { name: 'Beans & stew' },
      { name: 'Moi moi' },
      { name: 'Akara', dietary: ['vegetarian'] },
    ],
  },
  {
    id: 'yam',
    maxVarieties: null,
    items: [
      { name: 'Yam pottage' },
      { name: 'Yam & stew' },
    ],
  },
  {
    id: 'peppersoup',
    maxVarieties: null,
    items: [
      { name: 'Fish peppersoup', dietary: ['seafood'] },
      { name: 'Beef peppersoup', dietary: ['meat'] },
      { name: 'Goat meat peppersoup', dietary: ['meat'] },
      { name: 'Bushmeat peppersoup', dietary: ['meat'] },
    ],
  },
  {
    id: 'snacks',
    maxVarieties: null,
    isAdditional: true,
    items: [
      { name: 'Burgers', dietary: ['meat', 'gluten'] },
      { name: 'Meat pie', dietary: ['meat', 'gluten'] },
      { name: 'Chin-chin', dietary: ['vegetarian', 'gluten'] },
      { name: 'Chips', dietary: ['vegetarian'] },
      { name: 'Groundnuts', dietary: ['vegetarian', 'nuts'] },
      { name: 'Cake', dietary: ['vegetarian', 'gluten'] },
      { name: 'Shawarma', dietary: ['meat', 'gluten'] },
      { name: 'Ice cream', dietary: ['vegetarian'] },
      { name: 'Fish pie', dietary: ['seafood', 'gluten'] },
      { name: 'Cashew nuts', dietary: ['vegetarian', 'nuts'] },
    ],
  },
];

export const POTLUCK_CATEGORIES: MenuCategory[] = MENU_CATEGORIES.filter((c) => !c.isAdditional);
export const ADDITIONAL_CATEGORIES: MenuCategory[] = MENU_CATEGORIES.filter((c) => c.isAdditional);

export const DISH_TO_CATEGORY: Record<string, MenuCategory> = {};
for (const category of MENU_CATEGORIES) {
  for (const item of category.items) {
    DISH_TO_CATEGORY[item.name] = category;
  }
}

export function computeMenuStats(contributions: Contribution[]): MenuStats {
  const dishClaimers: Record<string, string[]> = {};
  const claimedRiceSet = new Set<string>();
  const claimedSoupSet = new Set<string>();
  let foodCount = 0;
  let cashCount = 0;

  for (const entry of contributions) {
    if (entry.contributionType === 'Bringing food') {
      foodCount++;
      const uniqueEntryDishes = new Set(entry.dishes);
      for (const dish of uniqueEntryDishes) {
        if (!dishClaimers[dish]) {
          dishClaimers[dish] = [];
        }
        dishClaimers[dish].push(entry.fullName);

        const category = DISH_TO_CATEGORY[dish];
        if (category?.id === 'rice') {
          claimedRiceSet.add(dish);
        } else if (category?.id === 'soup') {
          claimedSoupSet.add(dish);
        }
      }
    } else if (entry.contributionType === 'Cash for drinks & service') {
      cashCount++;
    }
  }

  const claimedRiceVarieties = Array.from(claimedRiceSet);
  const claimedSoupVarieties = Array.from(claimedSoupSet);

  return {
    dishClaimers,
    claimedRiceVarieties,
    claimedSoupVarieties,
    riceCount: claimedRiceVarieties.length,
    soupCount: claimedSoupVarieties.length,
    riceMax: RICE_MAX_VARIETIES,
    soupMax: SOUP_MAX_VARIETIES,
    riceFull: claimedRiceVarieties.length >= RICE_MAX_VARIETIES,
    soupFull: claimedSoupVarieties.length >= SOUP_MAX_VARIETIES,
    foodCount,
    cashCount,
    totalCount: contributions.length,
  };
}

export function evaluateDishAvailability(
  dishName: string,
  selectedDishes: ReadonlySet<string>,
  stats: MenuStats,
): DishAvailability {
  const claimers = stats.dishClaimers[dishName] ?? [];
  const isClaimedBySomeone = claimers.length > 0;
  const isChecked = selectedDishes.has(dishName);
  const category = DISH_TO_CATEGORY[dishName];

  if (!category || isClaimedBySomeone || isChecked) {
    return {
      claimers,
      isClaimedBySomeone,
      isDisabled: false,
      lockReason: null,
    };
  }

  const claimedRiceSet = new Set(stats.claimedRiceVarieties);
  const claimedSoupSet = new Set(stats.claimedSoupVarieties);

  let userNewRiceCount = 0;
  let userNewSoupCount = 0;
  for (const selected of selectedDishes) {
    const selectedCategory = DISH_TO_CATEGORY[selected];
    if (selectedCategory?.id === 'rice' && !claimedRiceSet.has(selected)) {
      userNewRiceCount++;
    }
    if (selectedCategory?.id === 'soup' && !claimedSoupSet.has(selected)) {
      userNewSoupCount++;
    }
  }

  if (category.id === 'rice' && (stats.riceFull || stats.riceCount + userNewRiceCount >= RICE_MAX_VARIETIES)) {
    return {
      claimers,
      isClaimedBySomeone: false,
      isDisabled: true,
      lockReason: 'rice_cap',
    };
  }

  if (category.id === 'soup' && (stats.soupFull || stats.soupCount + userNewSoupCount >= SOUP_MAX_VARIETIES)) {
    return {
      claimers,
      isClaimedBySomeone: false,
      isDisabled: true,
      lockReason: 'soup_cap',
    };
  }

  return {
    claimers,
    isClaimedBySomeone: false,
    isDisabled: false,
    lockReason: null,
  };
}

export function validateContributionInput(
  rawInput: unknown,
  currentStats: MenuStats,
): ValidationResult {
  if (!rawInput || typeof rawInput !== 'object') {
    return { valid: false, errors: ['fullNameRequired'] };
  }

  const body = rawInput as Record<string, unknown>;
  const errors: ValidationErrorKey[] = [];

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const school = typeof body.school === 'string' ? body.school.trim() : '';
  const graduationClass =
    typeof body.graduationClass === 'string' ? body.graduationClass.trim() : '';
  const whatsappNumber = typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : '';
  const contributionType = body.contributionType;
  const servingQuantity = typeof body.servingQuantity === 'string' ? body.servingQuantity.trim() : '';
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

  if (whatsappNumber.length > 40) {
    errors.push('whatsappTooLong');
  }

  if (notes.length > 500) {
    errors.push('notesTooLong');
  }

  if (
    contributionType !== 'Bringing food' &&
    contributionType !== 'Cash for drinks & service'
  ) {
    errors.push('invalidContributionType');
    return { valid: false, errors };
  }

  if (contributionType === 'Cash for drinks & service') {
    const rawStatus = body.paymentStatus;
    const rawMode = body.paymentMode;
    const rawAmount = body.cashAmount;

    let parsedAmount = NaN;
    if (typeof rawAmount === 'number') {
      parsedAmount = rawAmount;
    } else if (typeof rawAmount === 'string') {
      const cleaned = rawAmount.replace(/[₦,\s]/g, '');
      if (cleaned.length > 0) {
        parsedAmount = Number(cleaned);
      }
    }

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      errors.push('cashAmountRequired');
    } else if (parsedAmount < CASH_MIN_AMOUNT) {
      errors.push('cashAmountTooLow');
    } else if (parsedAmount > CASH_MAX_AMOUNT) {
      errors.push('cashAmountTooHigh');
    }

    if (rawStatus !== 'paid' && rawStatus !== 'pending') {
      errors.push('invalidPaymentStatus');
    }

    if (typeof rawMode !== 'string' || !PAYMENT_MODES.includes(rawMode as PaymentMode)) {
      errors.push('invalidPaymentMode');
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
        whatsappNumber,
        contributionType,
        dishes: [],
        servingQuantity: '',
        cashAmount: Math.round(parsedAmount),
        paymentStatus: rawStatus as PaymentStatus,
        paymentMode: rawMode as PaymentMode,
        notes,
      },
    };
  }

  const rawDishes = Array.isArray(body.dishes) ? body.dishes : [];
  const uniqueDishes: string[] = [];
  const seen = new Set<string>();
  let hasInvalidDish = false;

  for (const item of rawDishes) {
    if (typeof item !== 'string') {
      hasInvalidDish = true;
      continue;
    }
    const trimmed = item.trim();
    if (!DISH_TO_CATEGORY[trimmed]) {
      hasInvalidDish = true;
      continue;
    }
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      uniqueDishes.push(trimmed);
    }
  }

  if (hasInvalidDish) {
    errors.push('invalidDish');
  }

  if (uniqueDishes.length === 0) {
    errors.push('dishesRequired');
  }

  if (!servingQuantity) {
    errors.push('servingQuantityRequired');
  } else if (servingQuantity.length > 120) {
    errors.push('servingQuantityTooLong');
  }

  const projectedRice = new Set(currentStats.claimedRiceVarieties);
  const projectedSoup = new Set(currentStats.claimedSoupVarieties);

  for (const dish of uniqueDishes) {
    const category = DISH_TO_CATEGORY[dish];
    if (category?.id === 'rice') {
      projectedRice.add(dish);
    } else if (category?.id === 'soup') {
      projectedSoup.add(dish);
    }
  }

  if (projectedRice.size > RICE_MAX_VARIETIES) {
    errors.push('riceCapExceeded');
  }

  if (projectedSoup.size > SOUP_MAX_VARIETIES) {
    errors.push('soupCapExceeded');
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
      whatsappNumber,
      contributionType,
      dishes: uniqueDishes,
      servingQuantity,
      cashAmount: 0,
      notes,
    },
  };
}

export interface WhatsAppSummaryLabels {
  title: string;
  eventDate?: string;
  eventVenue?: string;
  riceVarieties: string;
  soupVarieties: string;
  foodSection: string;
  cashSection: string;
  noneYet: string;
  translateDish?: (dishName: string) => string;
}

export function formatWhatsAppSummary(
  contributions: Contribution[],
  stats: MenuStats,
  labels: WhatsAppSummaryLabels,
): string {
  const foodEntries = contributions.filter((c) => c.contributionType === 'Bringing food');
  const cashEntries = contributions.filter((c) => c.contributionType === 'Cash for drinks & service');
  const formatDish = labels.translateDish ?? ((d: string) => d);

  const lines: string[] = [
    `*${labels.title}*`,
    ...(labels.eventDate ? [`*Date:* ${labels.eventDate}`] : []),
    ...(labels.eventVenue ? [`*Venue:* ${labels.eventVenue}`] : []),
    `${labels.riceVarieties}: ${stats.riceCount}/${stats.riceMax} | ${labels.soupVarieties}: ${stats.soupCount}/${stats.soupMax}`,
    '',
    `*${labels.foodSection}*`,
  ];

  if (foodEntries.length === 0) {
    lines.push(`_${labels.noneYet}_`);
  } else {
    foodEntries.forEach((entry, idx) => {
      const potluckDishes = entry.dishes
        .filter((d) => !DISH_TO_CATEGORY[d]?.isAdditional)
        .map(formatDish);
      const additionalDishes = entry.dishes
        .filter((d) => DISH_TO_CATEGORY[d]?.isAdditional)
        .map(formatDish);
      const dishParts: string[] = [];
      if (potluckDishes.length > 0) {
        dishParts.push(potluckDishes.join(', '));
      }
      if (additionalDishes.length > 0) {
        dishParts.push(`Additionals: ${additionalDishes.join(', ')}`);
      }
      const qtyText = entry.servingQuantity ? ` (${entry.servingQuantity})` : '';
      lines.push(`${idx + 1}. *${entry.fullName}* - ${dishParts.join(' · ')}${qtyText}`);
    });
  }

  lines.push('');
  lines.push(`*${labels.cashSection}*`);

  if (cashEntries.length === 0) {
    lines.push(`_${labels.noneYet}_`);
  } else {
    cashEntries.forEach((entry, idx) => {
      const amountText =
        typeof entry.cashAmount === 'number' && entry.cashAmount >= CASH_MIN_AMOUNT
          ? `₦${entry.cashAmount.toLocaleString('en-US')} `
          : '';
      const statusText = entry.paymentStatus === 'paid' ? 'Paid' : 'Pending';
      const modeText = entry.paymentMode ? ` via ${entry.paymentMode}` : '';
      const noteText = entry.notes ? ` _(${entry.notes})_` : '';
      lines.push(`${idx + 1}. *${entry.fullName}* - ${amountText}${statusText}${modeText}${noteText}`);
    });
  }

  return lines.join('\n');
}
