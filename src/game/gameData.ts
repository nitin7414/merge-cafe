import { STRINGS } from './strings';

/**
 * Single flag to enable/disable the backquote (`) debug panel.
 * Automatically disabled in production builds.
 */
export const ENABLE_DEBUG_PANEL = import.meta.env.DEV;

export interface ItemTierConfig {
  tier: number;
  name: string;
  tileBg: string;
  tileBorder: string;
  accent: string;
  badgeText: string;
  baseReward: number;
}

export const TIERS_CONFIG: readonly ItemTierConfig[] = [
  {
    tier: 1,
    name: STRINGS.tiers[1],
    tileBg: '#F4EDE2',
    tileBorder: '#DECDB7',
    accent: '#7A4B2A',
    badgeText: '#5C351B',
    baseReward: 4,
  },
  {
    tier: 2,
    name: STRINGS.tiers[2],
    tileBg: '#F2E9DD',
    tileBorder: '#D6BEA2',
    accent: '#8B5A2B',
    badgeText: '#5C3A1B',
    baseReward: 10,
  },
  {
    tier: 3,
    name: STRINGS.tiers[3],
    tileBg: '#F4E8D8',
    tileBorder: '#D5B590',
    accent: '#B57134',
    badgeText: '#6F4018',
    baseReward: 25,
  },
  {
    tier: 4,
    name: STRINGS.tiers[4],
    tileBg: '#F9EBD4',
    tileBorder: '#E3BF84',
    accent: '#C97B23',
    badgeText: '#7D470F',
    baseReward: 65,
  },
  {
    tier: 5,
    name: STRINGS.tiers[5],
    tileBg: '#F8E7E8',
    tileBorder: '#E2B4B9',
    accent: '#C44D5E',
    badgeText: '#7D2835',
    baseReward: 160,
  },
  {
    tier: 6,
    name: STRINGS.tiers[6],
    tileBg: '#F7E5EC',
    tileBorder: '#DDAEC0',
    accent: '#B04672',
    badgeText: '#6E2343',
    baseReward: 400,
  },
  {
    tier: 7,
    name: STRINGS.tiers[7],
    tileBg: '#E9F2EC',
    tileBorder: '#B1D1BC',
    accent: '#3F825C',
    badgeText: '#245238',
    baseReward: 1000,
  },
  {
    tier: 8,
    name: STRINGS.tiers[8],
    tileBg: '#ECEBF6',
    tileBorder: '#C0BCE0',
    accent: '#5E539B',
    badgeText: '#3A316B',
    baseReward: 2500,
  },
  {
    tier: 9,
    name: STRINGS.tiers[9],
    tileBg: '#F8ECDC',
    tileBorder: '#DFBA88',
    accent: '#B8691D',
    badgeText: '#6E3C0C',
    baseReward: 6250,
  },
  {
    tier: 10,
    name: STRINGS.tiers[10],
    tileBg: '#FBF1D6',
    tileBorder: '#DFB656',
    accent: '#B87E0F',
    badgeText: '#6B4605',
    baseReward: 15625,
  },
] as const;

export interface CustomerProfileConfig {
  avatarId: number;
  name: string;
  skin: string;
  hair: string;
  shirt: string;
  accent: string;
  style: 'bun' | 'curly' | 'bob' | 'beanie' | 'glasses' | 'beret';
}

export type CustomerOrderKind = 'regular' | 'rush' | 'vip' | 'combo';

export interface CustomerMechanicsConfig {
  defaultSlots: number;
  rushUnlockServed: number;
  rushUnlockTier: number;
  rushDurationMs: number;
  rushBonusMultiplier: number;
  rushChance: number;
  vipUnlockServed: number;
  vipUnlockTier: number;
  vipBonusMultiplier: number;
  vipChance: number;
  comboUnlockServed: number;
  comboUnlockTier: number;
  comboBonusMultiplier: number;
  comboChance: number;
}

export const CUSTOMERS_CONFIG = {
  profiles: [
    {
      avatarId: 0,
      name: 'Maya',
      skin: '#F2C7A5',
      hair: '#3A251B',
      shirt: '#4A7C64',
      accent: '#D98C45',
      style: 'bun',
    },
    {
      avatarId: 1,
      name: 'Leo',
      skin: '#D69F78',
      hair: '#241B17',
      shirt: '#B86A3B',
      accent: '#E8C57B',
      style: 'curly',
    },
    {
      avatarId: 2,
      name: 'Hana',
      skin: '#F5D4BA',
      hair: '#2B232B',
      shirt: '#B35568',
      accent: '#F5E4D3',
      style: 'bob',
    },
    {
      avatarId: 3,
      name: 'Theo',
      skin: '#E6B792',
      hair: '#6B4226',
      shirt: '#53688A',
      accent: '#D68D3E',
      style: 'beanie',
    },
    {
      avatarId: 4,
      name: 'Nora',
      skin: '#9E6846',
      hair: '#1F1714',
      shirt: '#C48836',
      accent: '#FBF4E8',
      style: 'glasses',
    },
    {
      avatarId: 5,
      name: 'Sam',
      skin: '#ECC3A1',
      hair: '#874D2E',
      shirt: '#695A8C',
      accent: '#C95A6B',
      style: 'beret',
    },
  ] as readonly CustomerProfileConfig[],
  mechanics: {
    defaultSlots: 3,
    rushUnlockServed: 5,
    rushUnlockTier: 3,
    rushDurationMs: 35_000,
    rushBonusMultiplier: 1.5,
    rushChance: 0.28,
    vipUnlockServed: 12,
    vipUnlockTier: 5,
    vipBonusMultiplier: 2.0,
    vipChance: 0.22,
    comboUnlockServed: 20,
    comboUnlockTier: 6,
    comboBonusMultiplier: 2.25,
    comboChance: 0.2,
  } as CustomerMechanicsConfig,
} as const;

export type UpgradeId =
  | 'fasterSpawn'
  | 'autoMerge'
  | 'spawnTier'
  | 'customerSlots'
  | 'coinMultiplier';

export interface UpgradeConfigItem {
  id: UpgradeId;
  title: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
}

export const UPGRADES_CONFIG = {
  items: [
    {
      id: 'fasterSpawn',
      title: STRINGS.shop.upgrades.fasterSpawn.title,
      description: STRINGS.shop.upgrades.fasterSpawn.description,
      maxLevel: 8,
      baseCost: 15,
      costMultiplier: 1.85,
    },
    {
      id: 'coinMultiplier',
      title: STRINGS.shop.upgrades.coinMultiplier.title,
      description: STRINGS.shop.upgrades.coinMultiplier.description,
      maxLevel: 7,
      baseCost: 25,
      costMultiplier: 2.1,
    },
    {
      id: 'autoMerge',
      title: STRINGS.shop.upgrades.autoMerge.title,
      description: STRINGS.shop.upgrades.autoMerge.description,
      maxLevel: 7,
      baseCost: 35,
      costMultiplier: 2.05,
    },
    {
      id: 'customerSlots',
      title: STRINGS.shop.upgrades.customerSlots.title,
      description: STRINGS.shop.upgrades.customerSlots.description,
      maxLevel: 2,
      baseCost: 50,
      costMultiplier: 4.0,
    },
    {
      id: 'spawnTier',
      title: STRINGS.shop.upgrades.spawnTier.title,
      description: STRINGS.shop.upgrades.spawnTier.description,
      maxLevel: 4,
      baseCost: 60,
      costMultiplier: 3.6,
    },
  ] as readonly UpgradeConfigItem[],
  spawnIntervalMs: [3000, 2450, 2000, 1650, 1350, 1100, 900, 750, 600] as const,
  autoMergeIntervalMs: [0, 5500, 4300, 3300, 2500, 1900, 1400, 1000] as const,
  coinMultiplierTable: [1.0, 1.25, 1.55, 1.95, 2.45, 3.1, 3.9, 5.0] as const,
} as const;
