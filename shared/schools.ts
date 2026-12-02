export interface UnitySchoolGroup {
  label: string;
  schools: readonly string[];
}

export const UNITY_SCHOOL_GROUPS: readonly UnitySchoolGroup[] = [
  {
    label: 'Flagship & Special Federal Unity Schools',
    schools: [
      "King's College, Lagos",
      "Queen's College, Yaba, Lagos",
      'Federal Government Academy, Suleja',
    ],
  },
  {
    label: 'Federal Government Colleges (FGC)',
    schools: [
      'FGC Anka',
      'FGC Azare',
      'FGC Billiri',
      'FGC Birnin Kebbi',
      'FGC Birnin Yauri',
      'FGC Buni-Yadi',
      'FGC Daura',
      'FGC Enugu',
      'FGC Ganye',
      'FGBC Garki, Abuja',
      'FGC Hadejia',
      'FGC Ibillo',
      'FGC Idoani',
      'FGC Igarra',
      'FGC Ijanikin, Lagos',
      'FGC Ikom',
      'FGC Ikole-Ekiti',
      'FGC Ikot Ekpene',
      'FGC Ikirun',
      'FGC Ilorin',
      'FGC Jos',
      'FGC Kaduna',
      'FGC Kano',
      'FGC Keffi',
      'FGC Kiyawa',
      'FGC Kwali',
      'FGC Maiduguri',
      'FGC Minna',
      'FGC New Bussa',
      'FGC Nise',
      'FGC Odi',
      'FGC Odogbolu',
      'FGC Ogbomoso',
      'FGC Ohafia',
      'FGC Okigwe',
      'FGC Okposi',
      'FGC Otobi',
      'FGC Port Harcourt',
      'FGC Rubochi',
      'FGC Sokoto',
      'FGC Ugwolawo',
      'FGC Vandeikya',
      'FGC Warri',
      'FGC Wukari',
      'FGC Yola',
    ],
  },
  {
    label: "Federal Government Girls' Colleges (FGGC)",
    schools: [
      'FGGC Abaji',
      'FGGC Abuloma',
      'FGGC Akure',
      'FGGC Argungu',
      'FGGC Bajoga',
      'FGGC Bakori',
      'FGGC Bauchi',
      'FGGC Benin City',
      'FGGC Bida',
      'FGGC Bwari',
      'FGGC Calabar',
      'FGGC Efon-Alaiye',
      'FGGC Ezzamgbo',
      'FGGC Funtua',
      'FGGC Garki',
      'FGGC Gboko',
      'FGGC Gusau',
      'FGGC Ibusa',
      'FGGC Ikot Obio Itong',
      'FGGC Imiringi',
      'FGGC Ipetumodu',
      'FGGC Jalingo',
      'FGGC Kabba',
      'FGGC Kachia',
      'FGGC Kazaure',
      'FGGC Keana',
      'FGGC Langtang',
      'FGGC Lejja',
      'FGGC Makurdi',
      'FGGC Minjibir',
      'FGGC Monguno',
      'FGGC New Bussa',
      'FGGC Omu-Aran',
      'FGGC Onitsha',
      'FGGC Owerri',
      'FGGC Oyo',
      'FGGC Potiskum',
      'FGGC Rubochi',
      'FGGC Sagamu',
      'FGGC Tambuwal',
      'FGGC Umuahia',
      'FGGC Usi-Ekiti',
      'FGGC Yola',
      'FGGC Zaria',
    ],
  },
  {
    label: 'Federal Science & Technical Colleges (FSTC / FTC)',
    schools: [
      'FSTC Ahoada',
      'FSTC Amuzu',
      'FSTC Awgu',
      'FSTC Awka',
      'FSTC Dayi',
      'FSTC Doma',
      'FSTC Ganduje',
      'FSTC Gashua',
      'FSTC Gwandu',
      'FSTC Igangan',
      'FSTC Ijebu-Imusin',
      'FSTC Ikare-Akoko',
      'FSTC Ikole-Ekiti',
      'FSTC Ilesa',
      'FSTC Ilorin',
      'FSTC Jalingo',
      'FSTC Kafanchan',
      'FSTC Kuta-Shiroro',
      'FSTC Lassa',
      'FSTC Mallam Madori (Birniwa)',
      'FSTC Michika',
      'FSTC Ogugu',
      'FSTC Oguta',
      'FSTC Ohanso',
      'FSTC Oro-Ago',
      'FSTC Orozo',
      'FSTC Otukpo (Otobi)',
      'FSTC Patigi',
      'FSTC Tungbo',
      'FSTC Uromi',
      'FSTC Usi-Ekiti',
      'FSTC Uyo',
      'FSTC Yaba, Lagos',
      'FSTC Zuru',
    ],
  },
  {
    label: 'Federal Science Colleges (FSC)',
    schools: [
      'Federal Science College, Ogoja',
      'Federal Science College, Sokoto',
    ],
  },
  {
    label: 'Other Unity / Federal College',
    schools: ['Other Federal Unity College'],
  },
];

export const UNITY_SCHOOLS: readonly string[] = UNITY_SCHOOL_GROUPS.flatMap(
  (group) => group.schools,
);

const UNITY_SCHOOL_SET = new Set<string>(UNITY_SCHOOLS);

export function isValidUnitySchool(value: unknown): value is string {
  return typeof value === 'string' && UNITY_SCHOOL_SET.has(value.trim());
}

export const GRADUATION_CLASS_MIN_YEAR = 1960;
export const GRADUATION_CLASS_MAX_YEAR = 2026;

export const GRADUATION_CLASSES: readonly string[] = Array.from(
  { length: GRADUATION_CLASS_MAX_YEAR - GRADUATION_CLASS_MIN_YEAR + 1 },
  (_, idx) => String(GRADUATION_CLASS_MAX_YEAR - idx),
);

const GRADUATION_CLASS_SET = new Set<string>(GRADUATION_CLASSES);

export function isValidGraduationClass(value: unknown): value is string {
  return typeof value === 'string' && GRADUATION_CLASS_SET.has(value.trim());
}
