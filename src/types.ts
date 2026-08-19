export type OsmId = string;

export type ShopPoi = {
  osmId: OsmId;
  name: string;
  lat: number;
  lon: number;
  address: string;
  shopType?: string;
};

export type Point = { x: number; y: number };

export type Wall = { id: string; points: Point[] };

export type Room = { id: string; points: Point[] };

export type FixtureType = 'counter' | 'fridge' | 'rack' | 'checkout';

export type Fixture = {
  id: string;
  type: FixtureType;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  shelfCount: number;
};

export type CategoryId =
  | 'drinks'
  | 'dairy'
  | 'meat'
  | 'produce'
  | 'bakery'
  | 'grocery'
  | 'frozen'
  | 'home'
  | 'kids'
  | 'pets';

export type Product = {
  id: string;
  fixtureId: string;
  shelfIndex: number;
  name: string;
  barcode?: string;
  qty: number;
  category?: CategoryId;
  brand?: string;
  price?: number;
  unit?: string;
  image?: string;
  catalogId?: string;
};

export type FloorPlan = {
  walls: Wall[];
  rooms: Room[];
  fixtures: Fixture[];
  updatedAt: number;
};

export type EditorTool = 'select' | 'wall' | 'room';
