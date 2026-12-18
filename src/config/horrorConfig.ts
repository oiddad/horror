export interface MonsterVariant {
  id: string;
  name: string;
  furHex: number;
  overallsHex: number;
  strapHex: number;
  dripHex: number;
  accentHex: string;
}

export const PLAYER_EYE_HEIGHT = 1.62;
export const PLAYER_RADIUS = 0.34;

export const MONSTER_VARIANTS: MonsterVariant[] = [
  {
    id: 'drawing-original',
    name: 'Original Drawing',
    furHex: 0x6d28d9,
    overallsHex: 0x4b9cd3,
    strapHex: 0x1d4ed8,
    dripHex: 0xdc2626,
    accentHex: '#7c3aed',
  },
  {
    id: 'midnight-stalker',
    name: 'Dark Nightmare',
    furHex: 0x3b1266,
    overallsHex: 0x1e3a5f,
    strapHex: 0x0f172a,
    dripHex: 0xff1e42,
    accentHex: '#ff1e42',
  },
  {
    id: 'ghostly-pale',
    name: 'Ghostly Wraith',
    furHex: 0xc4b5fd,
    overallsHex: 0x64748b,
    strapHex: 0x334155,
    dripHex: 0x38bdf8,
    accentHex: '#38bdf8',
  },
  {
    id: 'toxic-fiend',
    name: 'Toxic Creeper',
    furHex: 0x4d7c0f,
    overallsHex: 0x1e293b,
    strapHex: 0x0f172a,
    dripHex: 0x84cc16,
    accentHex: '#84cc16',
  },
];
