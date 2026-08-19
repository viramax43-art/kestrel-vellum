export const GRID = 20;
export const MAX_SHELVES = 8;

export function snap(value: number): number {
  return Math.round(value / GRID) * GRID;
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export const FIXTURE_LABEL: Record<string, string> = {
  counter: 'Прилавок',
  fridge: 'Холодильник',
  rack: 'Стеллаж',
  checkout: 'Касса',
};

export const FIXTURE_COLOR: Record<string, string> = {
  counter: '#c4a574',
  fridge: '#6eb3d0',
  rack: '#7aaa6f',
  checkout: '#d18b8b',
};

export const DEFAULT_SIZE: Record<string, { w: number; h: number }> = {
  counter: { w: 160, h: 40 },
  fridge: { w: 80, h: 60 },
  rack: { w: 140, h: 40 },
  checkout: { w: 60, h: 60 },
};
