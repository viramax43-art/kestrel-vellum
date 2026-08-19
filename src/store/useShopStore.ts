import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Fixture, FloorPlan, OsmId, Product, ShopPoi } from '../types';

export function emptyPlan(): FloorPlan {
  return { walls: [], rooms: [], fixtures: [], updatedAt: Date.now() };
}

export function isDrawnPlan(plan: FloorPlan | undefined): boolean {
  if (!plan) return false;
  return plan.walls.length + plan.rooms.length + plan.fixtures.length > 0;
}

type ShopState = {
  stores: Record<OsmId, ShopPoi>;
  plans: Record<OsmId, FloorPlan>;
  products: Record<OsmId, Product[]>;
  upsertStore: (shop: ShopPoi) => void;
  ensurePlan: (osmId: OsmId) => void;
  setPlan: (osmId: OsmId, plan: FloorPlan) => void;
  upsertFixture: (osmId: OsmId, fixture: Fixture) => void;
  addProduct: (osmId: OsmId, product: Product) => void;
  moveProduct: (osmId: OsmId, productId: string, shelfIndex: number) => void;
  removeProduct: (osmId: OsmId, productId: string) => void;
  hasPlan: (osmId: OsmId) => boolean;
};

export const useShopStore = create<ShopState>()(
  persist(
    (set, get) => ({
      stores: {},
      plans: {},
      products: {},
      upsertStore: (shop) =>
        set((s) => ({ stores: { ...s.stores, [shop.osmId]: shop } })),
      ensurePlan: (osmId) => {
        if (get().plans[osmId]) return;
        set((s) => ({
          plans: { ...s.plans, [osmId]: emptyPlan() },
        }));
      },
      setPlan: (osmId, plan) =>
        set((s) => ({
          plans: { ...s.plans, [osmId]: { ...plan, updatedAt: Date.now() } },
        })),
      upsertFixture: (osmId, fixture) => {
        const plan = get().plans[osmId] ?? emptyPlan();
        const idx = plan.fixtures.findIndex((f) => f.id === fixture.id);
        const fixtures =
          idx === -1
            ? [...plan.fixtures, fixture]
            : plan.fixtures.map((f) => (f.id === fixture.id ? fixture : f));
        set((s) => ({
          plans: {
            ...s.plans,
            [osmId]: { ...plan, fixtures, updatedAt: Date.now() },
          },
        }));
      },
      addProduct: (osmId, product) =>
        set((s) => ({
          products: {
            ...s.products,
            [osmId]: [...(s.products[osmId] ?? []), product],
          },
        })),
      moveProduct: (osmId, productId, shelfIndex) =>
        set((s) => ({
          products: {
            ...s.products,
            [osmId]: (s.products[osmId] ?? []).map((p) =>
              p.id === productId ? { ...p, shelfIndex } : p,
            ),
          },
        })),
      removeProduct: (osmId, productId) =>
        set((s) => ({
          products: {
            ...s.products,
            [osmId]: (s.products[osmId] ?? []).filter((p) => p.id !== productId),
          },
        })),
      hasPlan: (osmId) => isDrawnPlan(get().plans[osmId]),
    }),
    { name: 'markup_shop.v1' },
  ),
);
