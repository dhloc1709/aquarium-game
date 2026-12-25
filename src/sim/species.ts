export type SpeciesId =
  | 'den-lam'
  | 'duoi-lua'
  | 'trang-nguyen'
  | 'ca-he'
  | 'thien-than-hoang-gia'
  | 'than-tien-moorish'
  | 'duoi-gai-xanh'
  | 'buom-mo-dai'
  | 'thien-than-lua'
  | 'mao-tien'
  | 'hong-y-banggai'
  | 'rong-bien-nho'
  | 'moi-tre-harlequin'
  | 'ca-mo'
  | 'bo-hom-vang'
  | 'luon-ruy-bang'
  | 'buom-sat'
  | 'mat-trang'
  | 'chuon-gurnard'
  | 'muc-nang'
  | 'bo-sung'
  | 'duoi-gai-achilles'
  | 'tom-anh-dao'
  | 'tom-ong'
  | 'noc-lun'
  | 'trai-ngoc'
  | 'noc-valentini'
  | 'ngua-vang'
  | 'noc-cham-sao'
  | 'ngua-gai'
  | 'oc-tao-vang'
  | 'oc-nerite'
  | 'oc-sung';

export interface Species {
  id: SpeciesId;
  name: string;
  /** One-time price to unlock the species in the shop; 0 = available from the start. */
  unlockCost: number;
  /** Minutes from fry to full-grown. */
  growMinutes: number;
  seedPrice: number;
  basePrice: number;
  /** Adult length in cm. */
  sizeCm: number;
  capacity: number;
  schooling: boolean;
  randomTail: boolean;
  /** Bottom dweller: forages on the gravel and eats leftover food. */
  bottom?: boolean;
  /** Body plan; missing = ordinary fish. Mussels never get hungry, filter the water and grow pearls. */
  kind?: 'fish' | 'shrimp' | 'puffer' | 'seahorse' | 'mussel' | 'snail';
}

export const SPECIES: Record<SpeciesId, Species> = {
  'den-lam': {
    id: 'den-lam',
    name: 'Đèn Lam',
    unlockCost: 0,
    growMinutes: 3 * 60,
    seedPrice: 20,
    basePrice: 55,
    sizeCm: 3,
    capacity: 1,
    schooling: true,
    randomTail: false,
  },
  'duoi-lua': {
    id: 'duoi-lua',
    name: 'Đuôi Lụa',
    unlockCost: 0,
    growMinutes: 4.5 * 60,
    seedPrice: 30,
    basePrice: 80,
    sizeCm: 4,
    capacity: 1,
    schooling: false,
    randomTail: true,
  },
  'trang-nguyen': {
    id: 'trang-nguyen',
    name: 'Cá Trạng Nguyên',
    unlockCost: 0,
    growMinutes: 6 * 60,
    seedPrice: 50,
    basePrice: 135,
    sizeCm: 5,
    capacity: 1,
    schooling: false,
    randomTail: false,
    bottom: true,
  },
  'ca-he': {
    id: 'ca-he',
    name: 'Cá Hề',
    unlockCost: 0,
    growMinutes: 4.5 * 60,
    seedPrice: 35,
    basePrice: 95,
    sizeCm: 5,
    capacity: 1,
    schooling: false,
    randomTail: false,
  },
  'thien-than-hoang-gia': {
    id: 'thien-than-hoang-gia',
    name: 'Thiên Thần Hoàng Gia',
    unlockCost: 600,
    growMinutes: 7.5 * 60,
    seedPrice: 80,
    basePrice: 215,
    sizeCm: 8,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'than-tien-moorish': {
    id: 'than-tien-moorish',
    name: 'Thần Tiên Moorish',
    unlockCost: 1000,
    growMinutes: 9 * 60,
    seedPrice: 100,
    basePrice: 270,
    sizeCm: 9,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'duoi-gai-xanh': {
    id: 'duoi-gai-xanh',
    name: 'Đuôi Gai Xanh',
    unlockCost: 500,
    growMinutes: 7.5 * 60,
    seedPrice: 75,
    basePrice: 200,
    sizeCm: 8,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'buom-mo-dai': {
    id: 'buom-mo-dai',
    name: 'Bướm Mỏ Dài',
    unlockCost: 350,
    growMinutes: 7.5 * 60,
    seedPrice: 70,
    basePrice: 185,
    sizeCm: 7,
    capacity: 1,
    schooling: false,
    randomTail: false,
  },
  'thien-than-lua': {
    id: 'thien-than-lua',
    name: 'Thiên Thần Lửa',
    unlockCost: 250,
    growMinutes: 6 * 60,
    seedPrice: 60,
    basePrice: 160,
    sizeCm: 6,
    capacity: 1,
    schooling: false,
    randomTail: false,
  },
  'mao-tien': {
    id: 'mao-tien',
    name: 'Cá Mao Tiên',
    unlockCost: 1200,
    growMinutes: 9 * 60,
    seedPrice: 110,
    basePrice: 290,
    sizeCm: 9,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'hong-y-banggai': {
    id: 'hong-y-banggai',
    name: 'Hồng Y Banggai',
    unlockCost: 0,
    growMinutes: 4.5 * 60,
    seedPrice: 40,
    basePrice: 105,
    sizeCm: 5,
    capacity: 1,
    schooling: true,
    randomTail: false,
  },
  'rong-bien-nho': {
    id: 'rong-bien-nho',
    name: 'Rồng Biển Nhỏ',
    unlockCost: 150,
    growMinutes: 6 * 60,
    seedPrice: 45,
    basePrice: 125,
    sizeCm: 5,
    capacity: 1,
    schooling: false,
    randomTail: false,
    bottom: true,
  },
  'moi-tre-harlequin': {
    id: 'moi-tre-harlequin',
    name: 'Môi Trề Harlequin',
    unlockCost: 1100,
    growMinutes: 9 * 60,
    seedPrice: 105,
    basePrice: 285,
    sizeCm: 9,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'ca-mo': {
    id: 'ca-mo',
    name: 'Cá Mó',
    unlockCost: 700,
    growMinutes: 7.5 * 60,
    seedPrice: 85,
    basePrice: 230,
    sizeCm: 9,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'bo-hom-vang': {
    id: 'bo-hom-vang',
    name: 'Bò Hòm Vàng',
    unlockCost: 200,
    growMinutes: 6 * 60,
    seedPrice: 55,
    basePrice: 145,
    sizeCm: 5,
    capacity: 1,
    schooling: false,
    randomTail: false,
  },
  'luon-ruy-bang': {
    id: 'luon-ruy-bang',
    name: 'Lươn Ruy Băng',
    unlockCost: 1500,
    growMinutes: 12 * 60,
    seedPrice: 140,
    basePrice: 380,
    sizeCm: 18,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'buom-sat': {
    id: 'buom-sat',
    name: 'Bướm Sắt',
    unlockCost: 800,
    growMinutes: 9 * 60,
    seedPrice: 90,
    basePrice: 240,
    sizeCm: 7,
    capacity: 1,
    schooling: false,
    randomTail: false,
  },
  'mat-trang': {
    id: 'mat-trang',
    name: 'Cá Mặt Trăng',
    unlockCost: 2000,
    growMinutes: 12 * 60,
    seedPrice: 150,
    basePrice: 400,
    sizeCm: 10,
    capacity: 3,
    schooling: false,
    randomTail: false,
  },
  'chuon-gurnard': {
    id: 'chuon-gurnard',
    name: 'Chuồn Gurnard',
    unlockCost: 550,
    growMinutes: 7.5 * 60,
    seedPrice: 80,
    basePrice: 215,
    sizeCm: 8,
    capacity: 2,
    schooling: false,
    randomTail: false,
    bottom: true,
  },
  'muc-nang': {
    id: 'muc-nang',
    name: 'Mực Nang Sặc Sỡ',
    unlockCost: 300,
    growMinutes: 6 * 60,
    seedPrice: 70,
    basePrice: 190,
    sizeCm: 6,
    capacity: 1,
    schooling: false,
    randomTail: false,
    bottom: true,
  },
  'bo-sung': {
    id: 'bo-sung',
    name: 'Bò Sừng',
    unlockCost: 400,
    growMinutes: 7.5 * 60,
    seedPrice: 70,
    basePrice: 185,
    sizeCm: 7,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'duoi-gai-achilles': {
    id: 'duoi-gai-achilles',
    name: 'Đuôi Gai Achilles',
    unlockCost: 900,
    growMinutes: 9 * 60,
    seedPrice: 95,
    basePrice: 255,
    sizeCm: 8,
    capacity: 2,
    schooling: false,
    randomTail: false,
  },
  'tom-anh-dao': {
    id: 'tom-anh-dao',
    name: 'Tôm Anh Đào',
    unlockCost: 100,
    growMinutes: 3 * 60,
    seedPrice: 15,
    basePrice: 40,
    sizeCm: 2.5,
    capacity: 0.5,
    schooling: true,
    randomTail: false,
    bottom: true,
    kind: 'shrimp',
  },
  'tom-ong': {
    id: 'tom-ong',
    name: 'Tôm Ong Pha Lê',
    unlockCost: 120,
    growMinutes: 4.5 * 60,
    seedPrice: 30,
    basePrice: 85,
    sizeCm: 2.5,
    capacity: 0.5,
    schooling: true,
    randomTail: false,
    bottom: true,
    kind: 'shrimp',
  },
  'noc-lun': {
    id: 'noc-lun',
    name: 'Cá Nóc Lùn',
    unlockCost: 160,
    growMinutes: 4.5 * 60,
    seedPrice: 40,
    basePrice: 105,
    sizeCm: 3,
    capacity: 1,
    schooling: false,
    randomTail: false,
    kind: 'puffer',
  },
  'trai-ngoc': {
    id: 'trai-ngoc',
    name: 'Trai Ngọc',
    unlockCost: 420,
    growMinutes: 6 * 60,
    seedPrice: 60,
    basePrice: 120,
    sizeCm: 6,
    capacity: 1,
    schooling: false,
    randomTail: false,
    bottom: true,
    kind: 'mussel',
  },
  'noc-valentini': {
    id: 'noc-valentini',
    name: 'Cá Nóc Valentini',
    unlockCost: 650,
    growMinutes: 7.5 * 60,
    seedPrice: 75,
    basePrice: 200,
    sizeCm: 7,
    capacity: 1,
    schooling: false,
    randomTail: false,
    kind: 'puffer',
  },
  'ngua-vang': {
    id: 'ngua-vang',
    name: 'Cá Ngựa Vàng',
    unlockCost: 750,
    growMinutes: 7.5 * 60,
    seedPrice: 90,
    basePrice: 240,
    sizeCm: 8,
    capacity: 1,
    schooling: false,
    randomTail: false,
    kind: 'seahorse',
  },
  'noc-cham-sao': {
    id: 'noc-cham-sao',
    name: 'Cá Nóc Chấm Sao',
    unlockCost: 1050,
    growMinutes: 9 * 60,
    seedPrice: 110,
    basePrice: 300,
    sizeCm: 9,
    capacity: 2,
    schooling: false,
    randomTail: false,
    kind: 'puffer',
  },
  'ngua-gai': {
    id: 'ngua-gai',
    name: 'Cá Ngựa Gai',
    unlockCost: 1300,
    growMinutes: 9 * 60,
    seedPrice: 120,
    basePrice: 320,
    sizeCm: 9,
    capacity: 1,
    schooling: false,
    randomTail: false,
    kind: 'seahorse',
  },
  'oc-tao-vang': {
    id: 'oc-tao-vang',
    name: 'Ốc Táo Vàng',
    unlockCost: 0,
    growMinutes: 4.5 * 60,
    seedPrice: 20,
    basePrice: 50,
    sizeCm: 3.5,
    capacity: 0.5,
    schooling: false,
    randomTail: false,
    bottom: true,
    kind: 'snail',
  },
  'oc-nerite': {
    id: 'oc-nerite',
    name: 'Ốc Nerite Ngựa Vằn',
    unlockCost: 110,
    growMinutes: 6 * 60,
    seedPrice: 30,
    basePrice: 80,
    sizeCm: 2.5,
    capacity: 0.5,
    schooling: false,
    randomTail: false,
    bottom: true,
    kind: 'snail',
  },
  'oc-sung': {
    id: 'oc-sung',
    name: 'Ốc Sừng',
    unlockCost: 180,
    growMinutes: 6 * 60,
    seedPrice: 40,
    basePrice: 100,
    sizeCm: 2,
    capacity: 0.5,
    schooling: false,
    randomTail: false,
    bottom: true,
    kind: 'snail',
  },
};

/** Species unlocked in a new game. */
export const FREE_SPECIES = (Object.keys(SPECIES) as SpeciesId[]).filter((id) => SPECIES[id].unlockCost === 0);

export const TAIL_COLOURS = ['#e8505b', '#f5a623', '#9b59ff', '#ff6fb5', '#3ccf91', '#ffd84d'];
