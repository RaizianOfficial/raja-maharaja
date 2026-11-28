import type { RoleType } from '../types/game';

export const TIMINGS = {
  SHUFFLE_MS: 1800,
  PICK_MS: 8000,
  RAJA_REVEAL_MS: 3000,
  SIPAHI_HUNT_MS: 25000,
  VERDICT_MS: 5000,
  MAX_ROUNDS: 20,
  MEME_COOLDOWN_MS: 3500,
} as const;

export interface RoyalAvatar {
  id: number;
  name: string;
  emoji: string;
  bgGradient: string;
  accent: string;
}

export const ROYAL_AVATARS: RoyalAvatar[] = [
  {
    id: 1,
    name: 'Maharaja',
    emoji: '🦁',
    bgGradient: 'from-amber-100 to-yellow-200',
    accent: '#B45309',
  },
  {
    id: 2,
    name: 'Maharani',
    emoji: '🦚',
    bgGradient: 'from-emerald-100 to-teal-200',
    accent: '#065F46',
  },
  {
    id: 3,
    name: 'Senapati',
    emoji: '🐯',
    bgGradient: 'from-red-100 to-orange-200',
    accent: '#991B1B',
  },
  {
    id: 4,
    name: 'Rajguru',
    emoji: '🐘',
    bgGradient: 'from-blue-100 to-indigo-200',
    accent: '#1E3A8A',
  },
  {
    id: 5,
    name: 'Shahi Baaz',
    emoji: '🦅',
    bgGradient: 'from-stone-100 to-amber-200',
    accent: '#78350F',
  },
  {
    id: 6,
    name: 'Chanakya',
    emoji: '🦊',
    bgGradient: 'from-rose-100 to-amber-100',
    accent: '#9F1239',
  },
];

export interface MemeDefinition {
  key: string;
  label: string;
  emoji: string;
  subtext: string;
  bgClass: string;
}

export const MEME_LIST: MemeDefinition[] = [
  {
    key: 'bhidu',
    label: 'Maza Aayega Bhidu',
    emoji: '😈',
    subtext: 'Chaos incoming',
    bgClass: 'from-orange-50 to-rose-50 border-orange-300',
  },
  {
    key: 'paisa',
    label: 'Paisa Hi Paisa',
    emoji: '🤑',
    subtext: '+1000 Raja swag',
    bgClass: 'from-emerald-50 to-teal-50 border-emerald-300',
  },
  {
    key: 'chhoti_bachi',
    label: 'Chhoti Bachi Ho?',
    emoji: '🤨',
    subtext: 'Rookie bluff',
    bgClass: 'from-sky-50 to-blue-50 border-sky-300',
  },
  {
    key: 'system',
    label: 'System Faad Denge',
    emoji: '🔥',
    subtext: 'Darbar domination',
    bgClass: 'from-yellow-50 to-orange-50 border-yellow-400',
  },
  {
    key: 'khel_khatam',
    label: 'Khel Khatam Beta',
    emoji: '💀',
    subtext: 'Pakda gaya!',
    bgClass: 'from-red-50 to-amber-50 border-red-300',
  },
  {
    key: 'gadbad',
    label: 'Kuchh Gadbad Hai',
    emoji: '🕵️',
    subtext: 'CID Saluke alert',
    bgClass: 'from-blue-50 to-indigo-50 border-blue-300',
  },
  {
    key: 'takleef',
    label: 'Kya Takleef Hai?',
    emoji: '😤',
    subtext: 'Overacting alert',
    bgClass: 'from-amber-50 to-yellow-50 border-amber-300',
  },
  {
    key: 'yaad_aya',
    label: 'Baap Re Yaad Aaya',
    emoji: '😱',
    subtext: 'Plot twist',
    bgClass: 'from-purple-50 to-indigo-50 border-indigo-300',
  },
  {
    key: 'koun_hai',
    label: 'Koun Hai Re?',
    emoji: '👀',
    subtext: 'Suspect spotted',
    bgClass: 'from-rose-50 to-red-50 border-rose-300',
  },
  {
    key: 'fhaaaaa',
    label: 'Fhaaaaa!',
    emoji: '💨',
    subtext: 'Instant roast',
    bgClass: 'from-stone-50 to-amber-50 border-stone-300',
  },
  {
    key: 'no_digas',
    label: 'No Digas Mamadas',
    emoji: '🤡',
    subtext: 'Pure bakwaas',
    bgClass: 'from-pink-50 to-rose-50 border-pink-300',
  },
  {
    key: 'gareeb',
    label: 'Jo Gareeb Hove...',
    emoji: '📉',
    subtext: 'Zero points pain',
    bgClass: 'from-slate-50 to-stone-100 border-slate-300',
  },
];

export const QUICK_REACTIONS = ['😂', '💀', '🤡', '👑', '🔥', '👀', '🍅', '🚓'] as const;

export const LOBBY_THROWABLES = ['🍅', '🌹', '👑', '💀'] as const;

export const ROLE_META: Record<
  RoleType,
  {
    title: string;
    hindiTitle: string;
    badge: string;
    pointsText: string;
    description: string;
    borderClass: string;
    badgeBg: string;
    textColor: string;
  }
> = {
  RAJA: {
    title: 'RAJA',
    hindiTitle: 'Maharaja',
    badge: '👑',
    pointsText: '+1000 pts',
    description: 'Auto-revealed at 3s. Command your Sipahi to catch the Chor!',
    borderClass: 'border-[#D97706] bg-gradient-to-br from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]',
    badgeBg: 'bg-[#B45309] text-white',
    textColor: 'text-[#B45309]',
  },
  MANTRI: {
    title: 'MANTRI',
    hindiTitle: 'Wazir',
    badge: '📜',
    pointsText: '+800 pts',
    description: 'Stay hidden! Convince the Sipahi that you are innocent.',
    borderClass: 'border-[#065F46] bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#A7F3D0]',
    badgeBg: 'bg-[#065F46] text-white',
    textColor: 'text-[#065F46]',
  },
  SIPAHI: {
    title: 'SIPAHI',
    hindiTitle: 'Kotwal',
    badge: '🛡️',
    pointsText: '+500 / 0 pts',
    description: 'Investigator! Arrest the Chor within 25s or lose 500 pts.',
    borderClass: 'border-[#1E3A8A] bg-gradient-to-br from-[#EFF6FF] via-[#DBEAFE] to-[#BFDBFE]',
    badgeBg: 'bg-[#1E3A8A] text-white',
    textColor: 'text-[#1E3A8A]',
  },
  CHOR: {
    title: 'CHOR',
    hindiTitle: 'Daku',
    badge: '🎭',
    pointsText: '0 / +500 pts',
    description: 'Bluff hard! If Sipahi arrests Mantri, you steal 500 pts!',
    borderClass: 'border-[#991B1B] bg-gradient-to-br from-[#FEF2F2] via-[#FEE2E2] to-[#FECACA]',
    badgeBg: 'bg-[#991B1B] text-white',
    textColor: 'text-[#991B1B]',
  },
};

export const FULL_ROOM_TOAST = 'Darbar full hai bhai (4/4)! Agle match mein aana.';
