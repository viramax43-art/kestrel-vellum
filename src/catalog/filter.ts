import type { CategoryId } from '../types';
import { CATALOG, type CatalogProduct } from './data';

export type CatalogQuery = {
  search: string;
  category: CategoryId | 'all';
  brands: string[];
  priceFrom: string;
  priceTo: string;
  stm: boolean;
  promo: boolean;
  sort: 'popular' | 'price-asc' | 'price-desc' | 'name';
};

export const EMPTY_QUERY: CatalogQuery = {
  search: '',
  category: 'all',
  brands: [],
  priceFrom: '',
  priceTo: '',
  stm: false,
  promo: false,
  sort: 'popular',
};

export function filterCatalog(
  items: CatalogProduct[],
  q: CatalogQuery,
): CatalogProduct[] {
  const s = q.search.trim().toLowerCase();
  const from = q.priceFrom ? Number(q.priceFrom) : -Infinity;
  const to = q.priceTo ? Number(q.priceTo) : Infinity;

  let list = items.filter((p) => {
    if (q.category !== 'all' && p.category !== q.category) return false;
    if (q.brands.length && !q.brands.includes(p.brand)) return false;
    if (p.price < from || p.price > to) return false;
    if (q.stm && !p.stm) return false;
    if (q.promo && !p.promo) return false;
    if (s) {
      const hay = `${p.name} ${p.brand} ${p.barcode ?? ''}`.toLowerCase();
      if (!hay.includes(s)) return false;
    }
    return true;
  });

  list = [...list].sort((a, b) => {
    if (q.sort === 'price-asc') return a.price - b.price;
    if (q.sort === 'price-desc') return b.price - a.price;
    if (q.sort === 'name') return a.name.localeCompare(b.name, 'ru');
    return b.popular - a.popular;
  });

  return list;
}

export function matchesProductSearch(
  name: string,
  brand: string | undefined,
  barcode: string | undefined,
  categoryLabel: string | undefined,
  search: string,
): boolean {
  const s = search.trim().toLowerCase();
  if (!s) return true;
  return `${name} ${brand ?? ''} ${barcode ?? ''} ${categoryLabel ?? ''}`
    .toLowerCase()
    .includes(s);
}

export function catalogById(id: string): CatalogProduct | undefined {
  return CATALOG.find((p) => p.id === id);
}

export function guessCatalogImage(name: string): string | undefined {
  const s = name.trim().toLowerCase().replaceAll('ё', 'е');
  if (!s) return undefined;
  if (/кока|coca|cola|кола/.test(s) && !/пепси|pepsi/.test(s)) {
    return CATALOG.find((p) => p.id === 'cat_cola')?.image;
  }
  if (/пепси|pepsi/.test(s)) {
    return CATALOG.find((p) => p.id === 'cat_pepsi')?.image;
  }
  const hit = CATALOG.find((p) => {
    const n = p.name.toLowerCase();
    const b = p.brand.toLowerCase();
    return n.includes(s) || s.includes(b) || s.includes(n.split(' ')[0]);
  });
  return hit?.image;
}
